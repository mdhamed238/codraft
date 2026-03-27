import { useEffect, useMemo, useRef, useState } from "react";
import type { WebrtcProvider } from "y-webrtc";
import type { UserAwareness } from "@/types";

export type PresenceStatus = "online" | "disconnected";

export interface PresenceUser {
  clientId: number;
  user: UserAwareness;
  status: PresenceStatus;
}

const DISCONNECT_TTL_MS = 10_000;

function hasName(state: unknown): state is UserAwareness {
  return !!state && typeof (state as UserAwareness).name === "string";
}

export function usePresence(provider: WebrtcProvider | null): PresenceUser[] {
  const [presenceMap, setPresenceMap] = useState<Map<number, PresenceUser>>(
    () => new Map(),
  );
  const removalTimers = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    if (!provider) return;
    const timers = removalTimers.current;

    const clearTimer = (clientId: number) => {
      const t = timers.get(clientId);
      if (t) {
        window.clearTimeout(t);
        timers.delete(clientId);
      }
    };

    const scheduleRemoval = (clientId: number) => {
      clearTimer(clientId);
      const t = window.setTimeout(() => {
        timers.delete(clientId);
        setPresenceMap((prev) => {
          const next = new Map(prev);
          next.delete(clientId);
          return next;
        });
      }, DISCONNECT_TTL_MS);
      timers.set(clientId, t);
    };

    const upsertOnlineFromStates = (states: Map<number, unknown>) => {
      setPresenceMap((prev) => {
        const next = new Map(prev);
        for (const [clientId, raw] of states.entries()) {
          if (!hasName(raw) || !raw.name.trim()) continue;
          clearTimer(clientId);
          next.set(clientId, {
            clientId,
            user: raw,
            status: "online",
          });
        }
        return next;
      });
    };

    upsertOnlineFromStates(
      provider.awareness.getStates() as Map<number, unknown>,
    );

    const handler = ({
      added,
      updated,
      removed,
    }: {
      added: number[];
      updated: number[];
      removed: number[];
    }) => {
      const states = provider.awareness.getStates() as Map<number, unknown>;

      if (added.length || updated.length) {
        upsertOnlineFromStates(states);
      }

      if (removed.length) {
        setPresenceMap((prev) => {
          const next = new Map(prev);
          for (const clientId of removed) {
            const existing = next.get(clientId);
            if (!existing) continue;
            next.set(clientId, { ...existing, status: "disconnected" });
            scheduleRemoval(clientId);
          }
          return next;
        });
      }
    };

    provider.awareness.on("change", handler as unknown as () => void);
    return () => {
      provider.awareness.off("change", handler as unknown as () => void);
      for (const [, t] of timers) window.clearTimeout(t);
      timers.clear();
      setPresenceMap(new Map());
    };
  }, [provider]);

  return useMemo(() => {
    // Deduplicate by uuid: same user in multiple tabs counts once.
    // Prefer "online" over "disconnected" when both exist.
    const byUuid = new Map<string, PresenceUser>();
    for (const entry of presenceMap.values()) {
      const existing = byUuid.get(entry.user.uuid);
      if (
        !existing ||
        (entry.status === "online" && existing.status === "disconnected")
      ) {
        byUuid.set(entry.user.uuid, entry);
      }
    }
    const list = Array.from(byUuid.values());
    list.sort((a, b) => a.user.name.localeCompare(b.user.name, "fr"));
    return list;
  }, [presenceMap]);
}

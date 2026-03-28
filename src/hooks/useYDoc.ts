import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Doc as YDoc } from "yjs";
import type { WebrtcProvider } from "y-webrtc";
import type { Role, UserAwareness, TokenStatus } from "@/types";
import {
  createYDoc,
  createWebRTCProvider,
  createIndexedDBProvider,
  setOwnerAwareness,
  setPeerAwareness,
  resolveRole,
  onAwarenessChange,
} from "@/lib/yjs";

interface UseYDocOptions {
  isOwner: boolean;
  userName: string;
  userUUID: string;
  accessToken?: string | null;
  accessType?: "view" | "edit";
  peerToken?: string | null;
}

interface UseYDocReturn {
  ydoc: YDoc;
  provider: WebrtcProvider | null;
  isSynced: boolean;
  role: Role;
  peers: UserAwareness[];
  tokenStatus: TokenStatus;
}

export function useYDoc(
  roomId: string,
  options: UseYDocOptions,
): UseYDocReturn {
  const { isOwner, userName, userUUID, accessToken, accessType, peerToken } =
    options;

  const [ydoc] = useState<YDoc>(() => createYDoc());
  const providerRef = useRef<WebrtcProvider | null>(null);
  const listenersRef = useRef(new Set<() => void>());
  const [isSynced, setIsSynced] = useState(false);
  const [role, setRole] = useState<Role>(isOwner ? "owner" : "viewer");
  const [tokenStatus, setTokenStatus] = useState<TokenStatus>(
    isOwner ? "valid" : "pending",
  );
  const [peers, setPeers] = useState<UserAwareness[]>([]);

  const subscribe = (callback: () => void) => {
    listenersRef.current.add(callback);
    return () => {
      listenersRef.current.delete(callback);
    };
  };

  const getSnapshot = () => providerRef.current;
  const provider = useSyncExternalStore(subscribe, getSnapshot, () => null);

  useEffect(() => {
    const listeners = listenersRef.current;

    const persistence = createIndexedDBProvider(ydoc, roomId);
    persistence.on("synced", () => setIsSynced(true));

    const webrtcProvider = createWebRTCProvider(ydoc, roomId);
    providerRef.current = webrtcProvider;
    listeners.forEach((cb) => cb());

    return () => {
      webrtcProvider.destroy();
      persistence.destroy();
      providerRef.current = null;
      listeners.forEach((cb) => cb());
      setIsSynced(false);
    };
  }, [ydoc, roomId]);

  useEffect(() => {
    if (!provider) return;

    const user = { name: userName, uuid: userUUID };

    if (isOwner) {
      setOwnerAwareness(
        provider,
        user,
        accessToken ?? null,
        accessType ?? "view",
      );
      return;
    }

    const unsub = onAwarenessChange(provider, () => {
      const result = resolveRole(provider, peerToken ?? null);
      if (result.status === "valid") {
        setRole(result.role);
        setTokenStatus("valid");
        setPeerAwareness(provider, user, result.role);
      } else if (result.status === "invalid-token") {
        setTokenStatus("invalid-token");
      } else {
        setTokenStatus("owner-absent");
      }
    });
    return unsub;
  }, [
    provider,
    isOwner,
    userName,
    userUUID,
    accessToken,
    accessType,
    peerToken,
  ]);

  useEffect(() => {
    if (!provider) return;

    return onAwarenessChange(provider, (states) => {
      const peerList: UserAwareness[] = [];
      states.forEach((state, clientId) => {
        if (clientId !== ydoc.clientID && state.name) {
          peerList.push(state);
        }
      });
      setPeers(peerList);
    });
  }, [provider, ydoc.clientID]);

  return { ydoc, provider, isSynced, role, peers, tokenStatus };
}

import { useState, useCallback, useEffect } from "react";
import * as Y from "yjs";
import { generateUUID } from "@/lib/uuid";
import { getContent, getVersions } from "@/lib/yjs";
import {
  serializeVersionRecord,
  deserializeVersionRecord,
  type VersionRecord,
} from "@/lib/versionStore";
import { enforceVersionLimit } from "@/lib/versionCleanup";
import { getContentFromSnapshot, restoreVersion } from "@/lib/versionRestore";
import type { Role } from "@/types";

export function useVersionHistory(
  ydoc: Y.Doc | null,
  docId: string,
  userName: string,
  role: Role,
) {
  const [versions, setVersions] = useState<VersionRecord[]>([]);

  // Reactively sync versions from the Yjs map — updates whenever any peer adds/removes a version
  useEffect(() => {
    if (!ydoc) return;
    const map = getVersions(ydoc);
    const sync = () => {
      const list: VersionRecord[] = [];
      map.forEach((json) => {
        try {
          list.push(deserializeVersionRecord(json));
        } catch {
          // skip malformed entries
        }
      });
      setVersions(list.sort((a, b) => b.createdAt - a.createdAt));
    };
    sync(); // initial read
    map.observe(sync);
    return () => map.unobserve(sync);
  }, [ydoc]);

  // No-op: state is kept in sync via the Yjs observer above
  const refresh = useCallback(() => {}, []);

  const createManualVersion = useCallback(
    (label: string) => {
      if (!ydoc || !docId) return;
      const content = getContent(ydoc).toString();
      const snapshot = Y.snapshot(ydoc);
      const record: VersionRecord = {
        id: generateUUID(),
        docId,
        label,
        createdAt: Date.now(),
        createdBy: userName,
        type: "manual",
        snapshotData: Y.encodeSnapshot(snapshot),
        contentPreview: content.slice(0, 200),
      };
      getVersions(ydoc).set(record.id, serializeVersionRecord(record));
      enforceVersionLimit(ydoc);
    },
    [ydoc, docId, userName],
  );

  const deleteVersion = useCallback(
    (id: string) => {
      if (!ydoc) return;
      getVersions(ydoc).delete(id);
    },
    [ydoc],
  );

  const previewVersion = useCallback(
    (version: VersionRecord): string | null => {
      if (!ydoc) return null;
      try {
        return getContentFromSnapshot(ydoc, version.snapshotData);
      } catch {
        return null;
      }
    },
    [ydoc],
  );

  const rollback = useCallback(
    async (version: VersionRecord) => {
      if (!ydoc || !docId) return;
      if (role !== "editor" && role !== "owner") return;
      // Save current state before rollback
      const currentContent = getContent(ydoc).toString();
      const preRollback: VersionRecord = {
        id: generateUUID(),
        docId,
        label: `Pre-restauration — ${new Date().toLocaleString("fr-FR")}`,
        createdAt: Date.now(),
        createdBy: userName,
        type: "manual",
        snapshotData: Y.encodeSnapshot(Y.snapshot(ydoc)),
        contentPreview: currentContent.slice(0, 200),
      };
      getVersions(ydoc).set(
        preRollback.id,
        serializeVersionRecord(preRollback),
      );
      // Restore the selected version
      try {
        restoreVersion(ydoc, version.snapshotData);
      } catch (e) {
        console.error(e);
        throw e;
      }
    },
    [ydoc, docId, userName, role],
  );

  return {
    versions,
    loading: false,
    refresh,
    createManualVersion,
    deleteVersion,
    previewVersion,
    rollback,
  };
}

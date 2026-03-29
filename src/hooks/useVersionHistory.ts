import { useState, useCallback } from "react";
import * as Y from "yjs";
import { generateUUID } from "@/lib/uuid";
import { getContent } from "@/lib/yjs";
import {
  getVersionsByDoc,
  saveVersion,
  deleteVersion as deleteVersionRecord,
  type VersionRecord,
} from "@/lib/versionStore";
import { enforceVersionLimit } from "@/lib/versionCleanup";
import { getContentFromSnapshot, restoreVersion } from "@/lib/versionRestore";

export function useVersionHistory(
  ydoc: Y.Doc | null,
  docId: string,
  userName: string,
) {
  const [versions, setVersions] = useState<VersionRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!docId) return;
    setLoading(true);
    const list = await getVersionsByDoc(docId);
    setVersions(list);
    setLoading(false);
  }, [docId]);

  const createManualVersion = useCallback(
    async (label: string) => {
      if (!ydoc || !docId) return;
      const content = getContent(ydoc).toString();
      const snapshot = Y.snapshot(ydoc);
      const snapshotData = Y.encodeSnapshot(snapshot);
      await saveVersion({
        id: generateUUID(),
        docId,
        label,
        createdAt: Date.now(),
        createdBy: userName,
        type: "manual",
        snapshotData,
        contentPreview: content.slice(0, 200),
      });
      await enforceVersionLimit(docId);
      await refresh();
    },
    [ydoc, docId, userName, refresh],
  );

  const deleteVersion = useCallback(
    async (id: string) => {
      await deleteVersionRecord(id);
      await refresh();
    },
    [refresh],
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
      // Save current state before rollback
      const currentContent = getContent(ydoc).toString();
      const currentSnapshot = Y.snapshot(ydoc);
      await saveVersion({
        id: generateUUID(),
        docId,
        label: `Pre-restauration — ${new Date().toLocaleString("fr-FR")}`,
        createdAt: Date.now(),
        createdBy: userName,
        type: "manual",
        snapshotData: Y.encodeSnapshot(currentSnapshot),
        contentPreview: currentContent.slice(0, 200),
      });
      // Restore the selected version
      restoreVersion(ydoc, version.snapshotData);
      await refresh();
    },
    [ydoc, docId, userName, refresh],
  );

  return {
    versions,
    loading,
    refresh,
    createManualVersion,
    deleteVersion,
    previewVersion,
    rollback,
  };
}

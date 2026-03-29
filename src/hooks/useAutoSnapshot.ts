import { useEffect, useRef } from "react";
import * as Y from "yjs";
import { generateUUID } from "@/lib/uuid";
import { getContent } from "@/lib/yjs";
import { saveVersion } from "@/lib/versionStore";
import { enforceVersionLimit } from "@/lib/versionCleanup";

const AUTO_SAVE_INTERVAL = 5 * 60 * 1000; // 5 minutes

export function useAutoSnapshot(
  ydoc: Y.Doc | null,
  docId: string,
  userName: string,
  enabled: boolean,
) {
  const lastContentRef = useRef<string | null>(null);

  useEffect(() => {
    if (!ydoc || !enabled || !docId) return;

    const capture = () => {
      const content = getContent(ydoc).toString();
      if (content === lastContentRef.current || content.length === 0) return;
      lastContentRef.current = content;

      const snapshot = Y.snapshot(ydoc);
      const snapshotData = Y.encodeSnapshot(snapshot);

      saveVersion({
        id: generateUUID(),
        docId,
        label: `Auto-save — ${new Date().toLocaleString("fr-FR")}`,
        createdAt: Date.now(),
        createdBy: userName,
        type: "auto",
        snapshotData,
        contentPreview: content.slice(0, 200),
      }).then(() => enforceVersionLimit(docId));
    };

    // Initialize last content so we don't snapshot immediately
    lastContentRef.current = getContent(ydoc).toString();

    const interval = setInterval(capture, AUTO_SAVE_INTERVAL);
    return () => clearInterval(interval);
  }, [ydoc, docId, userName, enabled]);
}

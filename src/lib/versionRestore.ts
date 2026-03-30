import * as Y from "yjs";
import { getContent } from "@/lib/yjs";

export function getContentFromSnapshot(
  liveDoc: Y.Doc,
  snapshotData: Uint8Array,
): string {
  const snapshot = Y.decodeSnapshot(snapshotData);
  const restoredDoc = Y.createDocFromSnapshot(liveDoc, snapshot);
  const content = restoredDoc.getText("content").toString();
  restoredDoc.destroy();
  return content;
}

export function restoreVersion(doc: Y.Doc, snapshotData: Uint8Array): void {
  try {
    const oldContent = getContentFromSnapshot(doc, snapshotData);
    const ytext = getContent(doc);
    doc.transact(() => {
      ytext.delete(0, ytext.length);
      ytext.insert(0, oldContent);
    });
  } catch (e) {
    console.error("Failed to restore version:", e);
    throw new Error("Version restoration failed — snapshot may be corrupt");
  }
}

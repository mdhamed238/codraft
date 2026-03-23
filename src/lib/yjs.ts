import * as Y from "yjs";
import { WebrtcProvider } from "y-webrtc";
import { IndexeddbPersistence } from "y-indexeddb";

const SIGNALING_SERVERS = [
  import.meta.env.VITE_SIGNALING_URL || "wss://signaling.yjs.dev",
];

/**
 * Create a new Y.Doc with the CoDraft document structure:
 * - Y.Text("content") → Markdown source
 * - Y.Map("comments") → Comments map
 * - Y.Map("meta")     → Document metadata (deletion flag, etc.)
 */
export function createYDoc(): Y.Doc {
  return new Y.Doc();
}

/**
 * Connect a Y.Doc to a WebRTC room for P2P sync.
 */
export function createWebRTCProvider(
  doc: Y.Doc,
  roomId: string,
): WebrtcProvider {
  return new WebrtcProvider(roomId, doc, {
    signaling: SIGNALING_SERVERS,
  });
}

/**
 * Persist a Y.Doc to IndexedDB for offline support.
 */
export function createIndexedDBProvider(
  doc: Y.Doc,
  roomId: string,
): IndexeddbPersistence {
  return new IndexeddbPersistence(roomId, doc);
}

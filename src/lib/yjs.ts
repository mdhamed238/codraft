import * as Y from "yjs";
import { WebrtcProvider } from "y-webrtc";
import { IndexeddbPersistence } from "y-indexeddb";
import { getUserColor, getUserColorHex } from "@/lib/userColors";
import type {
  Role,
  UserAwareness,
  OwnerAwareness,
  ResolveRoleResult,
} from "@/types";

const SIGNALING_SERVERS = [
  import.meta.env.VITE_SIGNALING_URL || "ws://192.168.166.84/codraft/ws/",
];

export function createYDoc(): Y.Doc {
  return new Y.Doc({ gc: false });
}

export function getContent(doc: Y.Doc): Y.Text {
  return doc.getText("content");
}

export function getComments(doc: Y.Doc): Y.Map<unknown> {
  return doc.getMap("comments");
}

export function getMeta(doc: Y.Doc): Y.Map<unknown> {
  return doc.getMap("meta");
}

export function createWebRTCProvider(
  doc: Y.Doc,
  roomId: string,
): WebrtcProvider {
  return new WebrtcProvider(roomId, doc, {
    signaling: SIGNALING_SERVERS,
  });
}

export function createIndexedDBProvider(
  doc: Y.Doc,
  roomId: string,
): IndexeddbPersistence {
  return new IndexeddbPersistence(roomId, doc);
}

function hashUUID(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i++) {
    hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function colorFromUUID(uuid: string): string {
  return getUserColor(hashUUID(uuid));
}

function hexColorFromUUID(uuid: string): string {
  return getUserColorHex(hashUUID(uuid));
}

export function setOwnerAwareness(
  provider: WebrtcProvider,
  user: { name: string; uuid: string },
  accessToken: string | null,
  accessType: "view" | "edit",
): void {
  const hexColor = hexColorFromUUID(user.uuid);
  const existing = provider.awareness.getLocalState() ?? {};
  provider.awareness.setLocalState({
    ...existing,
    name: user.name,
    uuid: user.uuid,
    color: colorFromUUID(user.uuid),
    role: "owner",
    accessToken,
    accessType,
    user: { name: user.name, color: hexColor, colorLight: hexColor + "33" },
  });
}

export function setPeerAwareness(
  provider: WebrtcProvider,
  user: { name: string; uuid: string },
  role: Role,
  relay?: { accessToken: string; accessType: "view" | "edit" },
): void {
  const hexColor = hexColorFromUUID(user.uuid);
  const existing = provider.awareness.getLocalState() ?? {};
  provider.awareness.setLocalState({
    ...existing,
    name: user.name,
    uuid: user.uuid,
    color: colorFromUUID(user.uuid),
    role,
    ...(relay && {
      accessToken: relay.accessToken,
      accessType: relay.accessType,
    }),
    user: { name: user.name, color: hexColor, colorLight: hexColor + "33" },
  });
}

export function resolveRole(
  provider: WebrtcProvider,
  peerToken: string | null,
): ResolveRoleResult {
  const states = provider.awareness.getStates();

  // Priority 1: owner is online — authoritative validation
  for (const [, state] of states) {
    const s = state as Partial<OwnerAwareness>;
    if (s.role === "owner" && s.accessToken) {
      if (peerToken === s.accessToken) {
        const role: Role = s.accessType === "edit" ? "editor" : "viewer";
        return { status: "valid", role };
      }
      return { status: "invalid-token" };
    }
  }

  // Priority 2: no owner, but a validated peer is relaying the token
  for (const [, state] of states) {
    const s = state as Partial<OwnerAwareness>;
    if (s.role !== "owner" && s.accessToken && peerToken === s.accessToken) {
      const role: Role = s.accessType === "edit" ? "editor" : "viewer";
      return { status: "valid", role };
    }
  }

  return { status: "owner-absent" };
}

export function onAwarenessChange(
  provider: WebrtcProvider,
  callback: (states: Map<number, UserAwareness>) => void,
): () => void {
  const handler = () => {
    callback(provider.awareness.getStates() as Map<number, UserAwareness>);
  };
  provider.awareness.on("change", handler);
  return () => provider.awareness.off("change", handler);
}

export function isDocumentDeleted(doc: Y.Doc): boolean {
  return getMeta(doc).get("deleted") === true;
}

export function markDocumentDeleted(doc: Y.Doc): void {
  getMeta(doc).set("deleted", true);
}

export async function purgeLocalDocument(roomId: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(roomId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteDocument(roomId: string): Promise<void> {
  const doc = createYDoc();
  const persistence = createIndexedDBProvider(doc, roomId);
  try {
    await persistence.whenSynced;
    markDocumentDeleted(doc);
    const webrtc = createWebRTCProvider(doc, roomId);
    await new Promise<void>((resolve) => setTimeout(resolve, 400));
    webrtc.destroy();
  } finally {
    persistence.destroy();
    doc.destroy();
  }
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(roomId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

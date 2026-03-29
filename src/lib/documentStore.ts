import type { Role } from "@/types";

const DB_NAME = "codraft-docs";
const STORE = "docs";

export interface DocRecord {
  id: string;
  title: string;
  isOwner: boolean;
  role: Role;
  createdAt: number;
  updatedAt: number;
  participants?: string[];
  deletedAt?: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getDocumentList(): Promise<DocRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    req.onsuccess = () => {
      const all = (req.result as DocRecord[]).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      );
      resolve(all);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getDocument(id: string): Promise<DocRecord | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as DocRecord) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDocument(doc: DocRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readwrite").objectStore(STORE).put(doc);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteDocumentRecord(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readwrite")
      .objectStore(STORE)
      .delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

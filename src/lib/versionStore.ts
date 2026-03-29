const DB_NAME = "codraft-versions";
const STORE = "versions";

export interface VersionRecord {
  id: string;
  docId: string;
  label: string;
  createdAt: number;
  createdBy: string;
  type: "auto" | "manual";
  snapshotData: Uint8Array;
  contentPreview: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex("docId", "docId", { unique: false });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getVersionsByDoc(
  docId: string,
): Promise<VersionRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const index = db
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .index("docId");
    const req = index.getAll(docId);
    req.onsuccess = () => {
      const all = (req.result as VersionRecord[]).sort(
        (a, b) => b.createdAt - a.createdAt,
      );
      resolve(all);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getVersion(id: string): Promise<VersionRecord | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as VersionRecord) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVersion(record: VersionRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readwrite")
      .objectStore(STORE)
      .put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteVersion(id: string): Promise<void> {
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

export async function deleteVersionsByDoc(docId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const index = store.index("docId");
    const req = index.openCursor(docId);
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function countVersionsByDoc(docId: string): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const index = db
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .index("docId");
    const req = index.count(docId);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

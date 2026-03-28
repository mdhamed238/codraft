const DB_NAME = "codraft-user";
const STORE = "user";
const KEY = "current";

export interface User {
  username: string;
  uuid: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getUser(): Promise<User | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve((req.result as User) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveUser(username: string, uuid: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readwrite")
      .objectStore(STORE)
      .put({ username, uuid }, KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

const FLAG_KEY = "dataWarningShown";
const DOC_ACCESS_PREFIX = "docAccess:";

export interface DocumentAccess {
  accessToken: string;
  accessType: "view" | "edit";
}

export async function getDataWarningShown(): Promise<boolean> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .get(FLAG_KEY);
    req.onsuccess = () => resolve(req.result === true);
    req.onerror = () => reject(req.error);
  });
}

export async function setDataWarningShown(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readwrite")
      .objectStore(STORE)
      .put(true, FLAG_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getDocumentAccess(
  docId: string,
): Promise<DocumentAccess | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readonly")
      .objectStore(STORE)
      .get(`${DOC_ACCESS_PREFIX}${docId}`);
    req.onsuccess = () => resolve((req.result as DocumentAccess) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteDocumentAccess(docId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readwrite")
      .objectStore(STORE)
      .delete(`${DOC_ACCESS_PREFIX}${docId}`);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function saveDocumentAccess(
  docId: string,
  access: DocumentAccess,
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction(STORE, "readwrite")
      .objectStore(STORE)
      .put(access, `${DOC_ACCESS_PREFIX}${docId}`);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

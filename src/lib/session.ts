import type { SessionSnapshot } from "@/lib/pdf/types";
import type { ToolId } from "@/lib/tools";

const DB_NAME = "privately-pdf-local";
const STORE_NAME = "workspace";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function put<T>(key: string, value: T): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(value, key);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error);
  });
}

async function get<T>(key: string): Promise<T | undefined> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => database.close();
  });
}

async function remove(key: string): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function stageFiles(files: File[]) {
  await put("pending-files", files);
}

export async function takeStagedFiles(): Promise<File[]> {
  const files = (await get<File[]>("pending-files")) ?? [];
  if (files.length) await remove("pending-files");
  return files;
}

export async function saveSession(snapshot: SessionSnapshot) {
  await put(`session-${snapshot.tool}`, snapshot);
}

export async function loadSession(tool: ToolId) {
  return get<SessionSnapshot>(`session-${tool}`);
}

export async function clearSession(tool: ToolId) {
  await remove(`session-${tool}`);
}

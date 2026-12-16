import type {
  CalculationRecord,
  LearningProgress,
  LocalSession,
  LocalUser,
  ProjectExportBundle,
  SavedGraph,
  StudyCollection,
  StudyNote,
  UserPreferences,
  WorkspaceModuleId,
} from '../types/math';

const DB_NAME = 'MathSphereDB';
const DB_VERSION = 1;

export type StoreName =
  | 'users'
  | 'sessions'
  | 'calculations'
  | 'graphs'
  | 'collections'
  | 'notes'
  | 'learningProgress';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains('users')) {
        const usersStore = db.createObjectStore('users', { keyPath: 'id' });
        usersStore.createIndex('email', 'email', { unique: true });
      }
      if (!db.objectStoreNames.contains('sessions')) {
        const sessionsStore = db.createObjectStore('sessions', { keyPath: 'id' });
        sessionsStore.createIndex('userId', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains('calculations')) {
        const calcStore = db.createObjectStore('calculations', { keyPath: 'id' });
        calcStore.createIndex('userId', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains('graphs')) {
        const graphsStore = db.createObjectStore('graphs', { keyPath: 'id' });
        graphsStore.createIndex('userId', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains('collections')) {
        const collStore = db.createObjectStore('collections', { keyPath: 'id' });
        collStore.createIndex('userId', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains('notes')) {
        const notesStore = db.createObjectStore('notes', { keyPath: 'id' });
        notesStore.createIndex('userId', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains('learningProgress')) {
        db.createObjectStore('learningProgress', { keyPath: 'userId' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

async function runTx<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = executor(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllByUser<T>(storeName: StoreName, userId: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index('userId');
    const req = index.getAll(userId);
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

export const dbService = {
  // Users
  async getUserById(id: string): Promise<LocalUser | undefined> {
    return runTx<LocalUser | undefined>('users', 'readonly', (s) => s.get(id));
  },

  async getUserByEmail(email: string): Promise<LocalUser | undefined> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('users', 'readonly');
      const idx = tx.objectStore('users').index('email');
      const req = idx.get(email.toLowerCase().trim());
      req.onsuccess = () => resolve(req.result as LocalUser | undefined);
      req.onerror = () => reject(req.error);
    });
  },

  async saveUser(user: LocalUser): Promise<void> {
    await runTx('users', 'readwrite', (s) => s.put(user));
  },

  // Sessions
  async saveSession(session: LocalSession): Promise<void> {
    await runTx('sessions', 'readwrite', (s) => s.put(session));
  },

  async getSession(id: string): Promise<LocalSession | undefined> {
    return runTx<LocalSession | undefined>('sessions', 'readonly', (s) => s.get(id));

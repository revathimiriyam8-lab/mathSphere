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
  },

  async getSessionsForUser(userId: string): Promise<LocalSession[]> {
    const list = await getAllByUser<LocalSession>('sessions', userId);
    return list.sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
  },

  async deleteSession(id: string): Promise<void> {
    await runTx('sessions', 'readwrite', (s) => s.delete(id));
  },

  async deleteOtherSessions(userId: string, keepSessionId: string): Promise<void> {
    const all = await this.getSessionsForUser(userId);
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('sessions', 'readwrite');
      const store = tx.objectStore('sessions');
      all.forEach((s) => {
        if (s.id !== keepSessionId) store.delete(s.id);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  // Calculations
  async getCalculations(userId: string): Promise<CalculationRecord[]> {
    const list = await getAllByUser<CalculationRecord>('calculations', userId);
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async saveCalculation(record: CalculationRecord): Promise<void> {
    await runTx('calculations', 'readwrite', (s) => s.put(record));
  },

  async deleteCalculation(id: string): Promise<void> {
    await runTx('calculations', 'readwrite', (s) => s.delete(id));
  },

  async clearCalculationsForUser(userId: string): Promise<void> {
    const items = await getAllByUser<CalculationRecord>('calculations', userId);
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('calculations', 'readwrite');
      const store = tx.objectStore('calculations');
      items.forEach((item) => store.delete(item.id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  // Graphs
  async getGraphs(userId: string): Promise<SavedGraph[]> {
    const list = await getAllByUser<SavedGraph>('graphs', userId);
    return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async saveGraph(graph: SavedGraph): Promise<void> {
    await runTx('graphs', 'readwrite', (s) => s.put(graph));
  },

  async deleteGraph(id: string): Promise<void> {
    await runTx('graphs', 'readwrite', (s) => s.delete(id));
  },

  // Collections
  async getCollections(userId: string): Promise<StudyCollection[]> {
    const list = await getAllByUser<StudyCollection>('collections', userId);
    return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async saveCollection(collection: StudyCollection): Promise<void> {
    await runTx('collections', 'readwrite', (s) => s.put(collection));
  },

  async deleteCollection(id: string, userId?: string): Promise<void> {
    await runTx('collections', 'readwrite', (s) => s.delete(id));
    if (!userId) return;
    const [calcs, graphs, notes] = await Promise.all([
      this.getCalculations(userId),
      this.getGraphs(userId),
      this.getNotes(userId),
    ]);
    await Promise.all([
      ...calcs
        .filter((c) => c.collectionId === id)
        .map((c) => this.saveCalculation({ ...c, collectionId: undefined })),
      ...graphs
        .filter((g) => g.collectionId === id)
        .map((g) => this.saveGraph({ ...g, collectionId: undefined })),
      ...notes
        .filter((n) => n.collectionId === id)
        .map((n) => this.saveNote({ ...n, collectionId: undefined })),
    ]);
  },

  // Notes
  async getNotes(userId: string): Promise<StudyNote[]> {
    const list = await getAllByUser<StudyNote>('notes', userId);
    return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async saveNote(note: StudyNote): Promise<void> {
    await runTx('notes', 'readwrite', (s) => s.put(note));
  },

  async deleteNote(id: string): Promise<void> {
    await runTx('notes', 'readwrite', (s) => s.delete(id));
  },

  // Learning Progress
  async getLearningProgress(userId: string): Promise<LearningProgress> {
    const existing = await runTx<LearningProgress | undefined>('learningProgress', 'readonly', (s) =>
      s.get(userId)
    );
    if (existing) return existing;
    return {
      userId,
      completedTopicIds: [],
      solvedProblemIds: [],
      quizAttempts: [],
      updatedAt: new Date().toISOString(),
    };
  },

  async saveLearningProgress(progress: LearningProgress): Promise<void> {
    await runTx('learningProgress', 'readwrite', (s) => s.put(progress));

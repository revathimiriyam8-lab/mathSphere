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
  },

  // Seed initial helpful workspace artifacts for a newly registered or demo user
  async seedInitialUserData(userId: string): Promise<void> {
    const existingCollections = await this.getCollections(userId);
    if (existingCollections.length > 0) return;

    const now = new Date().toISOString();
    const collId = `coll_${crypto.randomUUID()}`;

    await this.saveCollection({
      id: collId,
      userId,
      name: 'Calculus & Harmonic Analysis',
      description: 'Foundational derivatives, trigonometric waves, and quadratic roots.',
      subject: 'Calculus',
      createdAt: now,
      updatedAt: now,
    });

    await this.saveGraph({
      id: `graph_${crypto.randomUUID()}`,
      userId,
      title: 'Damped Harmonic Wave & Envelope',
      equations: [
        {
          id: 'eq_1',
          type: 'cartesian',
          expression: 'a * exp(-0.15 * abs(x)) * cos(b * x)',
          color: '#6D28D9',
          visible: true,
          lineStyle: 'solid',
        },
        {
          id: 'eq_2',
          type: 'cartesian',
          expression: 'a * exp(-0.15 * abs(x))',
          color: '#4F46E5',
          visible: true,
          lineStyle: 'dash',
        },
      ],
      parameters: [
        { name: 'a', value: 2, min: 0.5, max: 5, step: 0.1 },
        { name: 'b', value: 3, min: 0.5, max: 8, step: 0.1 },
      ],
      xRange: [-10, 10],
      yRange: [-3.5, 3.5],
      collectionId: collId,
      createdAt: now,
      updatedAt: now,
    });

    await this.saveCalculation({
      id: `calc_${crypto.randomUUID()}`,
      userId,
      module: 'scientific',
      title: 'Euler Identity Magnitude Check',
      expression: 'sin(pi / 6) + cos(pi / 3)',
      latex: '\\sin\\left(\\frac{\\pi}{6}\\right) + \\cos\\left(\\frac{\\pi}{3}\\right)',
      result: '1',
      isExact: true,
      angleMode: 'RAD',
      collectionId: collId,
      createdAt: now,
    });

    await this.saveNote({
      id: `note_${crypto.randomUUID()}`,
      userId,
      title: 'Fundamental Theorem of Calculus',
      content:
        'If f is continuous on [a, b] and F is an antiderivative of f, then the definite integral from a to b equals F(b) - F(a). Use Simpson’s rule in the Calculus Lab to observe O(h^4) convergence.',
      latexFormula: '\\int_a^b f(x)\\,dx = F(b) - F(a)',
      topicId: 'calc-integrals',
      collectionId: collId,
      createdAt: now,
      updatedAt: now,
    });
  },

  async clearUserWorkspaceData(userId: string, includeProgress = false): Promise<void> {
    const [calcs, graphs, colls, notes] = await Promise.all([
      this.getCalculations(userId),
      this.getGraphs(userId),
      this.getCollections(userId),
      this.getNotes(userId),
    ]);
    const db = await openDB();
    const stores: StoreName[] = includeProgress
      ? ['calculations', 'graphs', 'collections', 'notes', 'learningProgress']
      : ['calculations', 'graphs', 'collections', 'notes'];
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(stores, 'readwrite');
      calcs.forEach((c) => tx.objectStore('calculations').delete(c.id));
      graphs.forEach((g) => tx.objectStore('graphs').delete(g.id));
      colls.forEach((c) => tx.objectStore('collections').delete(c.id));
      notes.forEach((n) => tx.objectStore('notes').delete(n.id));
      if (includeProgress) {
        tx.objectStore('learningProgress').delete(userId);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  // Project JSON Export & Full Backup / Restore
  async exportProjectBundle(
    userId: string,
    collectionId?: string,
    includeFullBackup = false
  ): Promise<ProjectExportBundle> {
    const [allCalcs, allGraphs, allNotes, collections, learningProgress, user] = await Promise.all([
      this.getCalculations(userId),
      this.getGraphs(userId),
      this.getNotes(userId),
      this.getCollections(userId),
      includeFullBackup ? this.getLearningProgress(userId) : Promise.resolve(undefined),
      includeFullBackup ? this.getUserById(userId) : Promise.resolve(undefined),
    ]);

    const selectedCollection = collectionId
      ? collections.find((c) => c.id === collectionId)
      : undefined;

    const filterFn = <T extends { collectionId?: string }>(items: T[]) =>
      collectionId ? items.filter((item) => item.collectionId === collectionId) : items;

    const stripUser = <T extends { userId: string }>(items: T[]) =>
      items.map(({ userId: _u, ...rest }) => rest);

    const bundle: ProjectExportBundle = {
      format: includeFullBackup ? 'mathsphere-backup-v1' : 'mathsphere-project-v1',
      exportedAt: new Date().toISOString(),
      collection: selectedCollection,
      collections: !collectionId ? stripUser(collections) : undefined,
      calculations: stripUser(filterFn(allCalcs)),
      graphs: stripUser(filterFn(allGraphs)),
      notes: stripUser(filterFn(allNotes)),
    };

    if (includeFullBackup && learningProgress) {
      const { userId: _u, ...progressRest } = learningProgress;
      bundle.learningProgress = progressRest;
    }
    if (includeFullBackup && user) {
      bundle.preferences = user.preferences;
    }

    return bundle;
  },

  async importProjectBundle(
    userId: string,
    raw: unknown,
    options: { mode?: 'merge' | 'replace' } = {}
  ): Promise<{
    collectionsAdded: number;
    calculationsAdded: number;
    graphsAdded: number;
    notesAdded: number;
    progressRestored: boolean;
    preferencesRestored: boolean;
    updatedPreferences?: UserPreferences;
  }> {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Invalid JSON structure: expected a JSON object.');
    }
    const bundle = raw as Partial<ProjectExportBundle>;
    if (
      bundle.format !== 'mathsphere-project-v1' &&
      bundle.format !== 'mathsphere-backup-v1'
    ) {
      throw new Error(
        'Unsupported backup format. Expected mathsphere-project-v1 or mathsphere-backup-v1.'
      );
    }

    const mode = options.mode ?? 'merge';
    if (mode === 'replace') {
      await this.clearUserWorkspaceData(userId, Boolean(bundle.learningProgress));
    }

    const validModules: WorkspaceModuleId[] = [
      'scientific',
      'graphing',
      'equations',
      'linear-algebra',
      'calculus',
      'statistics',
    ];
    const now = new Date().toISOString();
    const collectionIdMap = new Map<string, string>();
    let collectionsAdded = 0;

    if (Array.isArray(bundle.collections)) {
      for (const coll of bundle.collections) {
        if (coll && typeof coll.name === 'string' && coll.name.trim()) {
          const newId = `coll_${crypto.randomUUID()}`;
          if (typeof coll.id === 'string') {
            collectionIdMap.set(coll.id, newId);
          }
          await this.saveCollection({
            id: newId,
            userId,
            name: coll.name.trim(),
            description: typeof coll.description === 'string' ? coll.description : '',
            subject: typeof coll.subject === 'string' ? coll.subject : 'General',
            createdAt: typeof coll.createdAt === 'string' ? coll.createdAt : now,
            updatedAt: now,
          });
          collectionsAdded++;
        }
      }
    }

    let singleCollectionId: string | undefined;
    if (bundle.collection && typeof bundle.collection.name === 'string' && bundle.collection.name.trim()) {
      const existingMapped =
        typeof bundle.collection.id === 'string'
          ? collectionIdMap.get(bundle.collection.id)
          : undefined;
      if (existingMapped) {
        singleCollectionId = existingMapped;
      } else {
        singleCollectionId = `coll_${crypto.randomUUID()}`;
        if (typeof bundle.collection.id === 'string') {
          collectionIdMap.set(bundle.collection.id, singleCollectionId);
        }
        await this.saveCollection({
          id: singleCollectionId,
          userId,
          name:
            mode === 'replace'
              ? bundle.collection.name.trim()
              : `${bundle.collection.name.trim()} (Imported)`,
          description: bundle.collection.description || '',
          subject: bundle.collection.subject || 'General',
          createdAt: bundle.collection.createdAt || now,
          updatedAt: now,
        });
        collectionsAdded++;
      }
    }

    const resolveCollectionId = (oldId?: string): string | undefined => {
      if (oldId && collectionIdMap.has(oldId)) return collectionIdMap.get(oldId);
      return singleCollectionId;
    };

    let calculationsAdded = 0;
    if (Array.isArray(bundle.calculations)) {
      for (const c of bundle.calculations) {
        if (c && typeof c.expression === 'string' && typeof c.result === 'string') {
          const mod: WorkspaceModuleId = validModules.includes(c.module)
            ? c.module
            : 'scientific';
          await this.saveCalculation({
            ...c,
            module: mod,
            title: typeof c.title === 'string' && c.title ? c.title : 'Imported Calculation',
            isExact: Boolean(c.isExact),
            id: `calc_${crypto.randomUUID()}`,
            userId,
            collectionId: resolveCollectionId(c.collectionId),
            createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
          });
          calculationsAdded++;
        }
      }
    }

    let graphsAdded = 0;
    if (Array.isArray(bundle.graphs)) {
      for (const g of bundle.graphs) {
        if (g && Array.isArray(g.equations) && g.equations.length > 0) {
          const xRange: [number, number] =
            Array.isArray(g.xRange) &&
            g.xRange.length === 2 &&
            Number.isFinite(g.xRange[0]) &&
            Number.isFinite(g.xRange[1])
              ? [g.xRange[0], g.xRange[1]]
              : [-8, 8];
          const yRange: [number, number] =
            Array.isArray(g.yRange) &&
            g.yRange.length === 2 &&
            Number.isFinite(g.yRange[0]) &&
            Number.isFinite(g.yRange[1])
              ? [g.yRange[0], g.yRange[1]]
              : [-5, 5];
          await this.saveGraph({
            ...g,
            title: typeof g.title === 'string' && g.title ? g.title : 'Imported Graph',
            parameters: Array.isArray(g.parameters) ? g.parameters : [],
            xRange,
            yRange,
            id: `graph_${crypto.randomUUID()}`,
            userId,
            collectionId: resolveCollectionId(g.collectionId),
            createdAt: typeof g.createdAt === 'string' ? g.createdAt : now,
            updatedAt: now,
          });
          graphsAdded++;
        }
      }
    }

    let notesAdded = 0;
    if (Array.isArray(bundle.notes)) {
      for (const n of bundle.notes) {
        if (n && typeof n.title === 'string' && typeof n.content === 'string') {
          await this.saveNote({
            ...n,
            id: `note_${crypto.randomUUID()}`,
            userId,
            collectionId: resolveCollectionId(n.collectionId),
            createdAt: typeof n.createdAt === 'string' ? n.createdAt : now,
            updatedAt: now,
          });
          notesAdded++;
        }
      }
    }

    let progressRestored = false;
    if (bundle.learningProgress && typeof bundle.learningProgress === 'object') {
      const lp = bundle.learningProgress;
      const incomingCompleted = Array.isArray(lp.completedTopicIds) ? lp.completedTopicIds : [];
      const incomingSolved = Array.isArray(lp.solvedProblemIds) ? lp.solvedProblemIds : [];
      const incomingQuizzes = Array.isArray(lp.quizAttempts) ? lp.quizAttempts : [];

      if (mode === 'replace') {
        await this.saveLearningProgress({
          userId,
          completedTopicIds: incomingCompleted,
          solvedProblemIds: incomingSolved,
          quizAttempts: incomingQuizzes,
          updatedAt: now,
        });
      } else {
        const existing = await this.getLearningProgress(userId);
        await this.saveLearningProgress({
          userId,
          completedTopicIds: Array.from(
            new Set([...existing.completedTopicIds, ...incomingCompleted])
          ),
          solvedProblemIds: Array.from(
            new Set([...existing.solvedProblemIds, ...incomingSolved])
          ),
          quizAttempts: [...existing.quizAttempts, ...incomingQuizzes],
          updatedAt: now,
        });
      }
      progressRestored = true;
    }

    let preferencesRestored = false;
    let updatedPreferences: UserPreferences | undefined;
    if (bundle.preferences && typeof bundle.preferences === 'object') {
      const user = await this.getUserById(userId);
      if (user) {
        updatedPreferences = {
          ...user.preferences,
          ...bundle.preferences,
        };
        await this.saveUser({ ...user, preferences: updatedPreferences });
        preferencesRestored = true;
      }
    }

    return {
      collectionsAdded,
      calculationsAdded,
      graphsAdded,
      notesAdded,
      progressRestored,
      preferencesRestored,
      updatedPreferences,
    };
  },
};

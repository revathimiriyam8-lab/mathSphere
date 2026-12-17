import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calculator,
  Download,
  FileText,
  FolderPlus,
  FunctionSquare,
  Grid2X2,
  LineChart,
  Search,
  Settings,
  Sigma,
  Star,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { dbService } from '../lib/db';
import { exportCalculationsAsPDF, exportCalculationsAsText, exportProjectJson } from '../lib/exportUtils';
import { LEARNING_TOPICS, FORMULA_LIBRARY } from '../data/learningContent';
import type {
  AppRoute,
  CalculationRecord,
  LearningProgress,
  LocalUser,
  SavedGraph,
  StudyCollection,
  StudyNote,
  WorkspaceModuleId,
} from '../types/math';

interface DashboardPageProps {
  user: LocalUser;
  calculations: CalculationRecord[];
  graphs: SavedGraph[];
  collections: StudyCollection[];
  notes: StudyNote[];
  progress: LearningProgress;
  onRefreshData: () => Promise<void>;
  onUpdateUser: (user: LocalUser) => Promise<void>;
  onOpenModule: (mod: WorkspaceModuleId, payload?: { expr?: string; graph?: SavedGraph }) => void;
  onNavigate: (route: AppRoute) => void;
}

const MODULE_META: Record<
  WorkspaceModuleId,
  { label: string; shortDesc: string; icon: typeof Calculator }
> = {
  scientific: { label: 'Scientific Calculator', shortDesc: 'Trig, logs, roots & factorials', icon: Calculator },
  graphing: { label: 'Graphing Calculator', shortDesc: 'Cartesian, parametric & polar', icon: LineChart },
  equations: { label: 'Equation Solver', shortDesc: 'Linear, quadratic, poly & systems', icon: FunctionSquare },
  'linear-algebra': { label: 'Linear Algebra', shortDesc: 'Matrices, inverses & eigenvalues', icon: Grid2X2 },
  calculus: { label: 'Calculus Lab', shortDesc: 'Derivatives, limits & integrals', icon: Sigma },
  statistics: { label: 'Statistics Lab', shortDesc: 'Distributions, histograms & fits', icon: TrendingUp },
};

export function DashboardPage({
  user,
  calculations,
  graphs,
  collections,
  notes,
  progress,
  onRefreshData,
  onUpdateUser,
  onOpenModule,
  onNavigate,
}: DashboardPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<WorkspaceModuleId | 'all'>('all');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [showNewColl, setShowNewColl] = useState(false);
  const [newCollName, setNewCollName] = useState('');
  const [newCollSubject, setNewCollSubject] = useState('Calculus');
  const [newCollDesc, setNewCollDesc] = useState('');
  const [collError, setCollError] = useState<string | null>(null);
  const [creatingColl, setCreatingColl] = useState(false);
  const [confirmDeleteCollId, setConfirmDeleteCollId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const collectionNameMap = new Map(collections.map((c) => [c.id, c.name]));

  const q = searchQuery.trim().toLowerCase();

  const filteredCalculations = calculations.filter((c) => {
    const matchesModule = historyFilter === 'all' || c.module === historyFilter;
    const matchesColl = selectedCollectionId === 'all' || c.collectionId === selectedCollectionId;
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.expression.toLowerCase().includes(q) ||
      c.result.toLowerCase().includes(q);
    return matchesModule && matchesColl && matchesSearch;
  });

  const filteredGraphs = graphs.filter((g) => {
    const matchesColl = selectedCollectionId === 'all' || g.collectionId === selectedCollectionId;
    const matchesSearch =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.equations.some((e) => e.expression.toLowerCase().includes(q));
    return matchesColl && matchesSearch;
  });

  const matchingFormulas = q
    ? FORMULA_LIBRARY.filter(
        (f) => f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
      )
    : [];

  const toggleFavoriteTool = async (mod: WorkspaceModuleId) => {
    const current = user.preferences.favoriteTools;
    const next = current.includes(mod) ? current.filter((m) => m !== mod) : [...current, mod];
    await onUpdateUser({
      ...user,
      preferences: { ...user.preferences, favoriteTools: next },
    });
  };

  const handleCreateCollection = async () => {
    setCollError(null);
    const trimmed = newCollName.trim();
    if (trimmed.length < 2) {
      setCollError('Collection name must be at least 2 characters.');
      return;
    }
    setCreatingColl(true);
    try {
      const now = new Date().toISOString();
      await dbService.saveCollection({
        id: `coll_${crypto.randomUUID()}`,
        userId: user.id,
        name: trimmed,
        subject: newCollSubject,
        description: newCollDesc.trim() || 'Custom study collection',
        createdAt: now,
        updatedAt: now,
      });
      setNewCollName('');
      setNewCollDesc('');
      setShowNewColl(false);
      await onRefreshData();
      setStatusMessage('Study collection created.');
    } finally {
      setCreatingColl(false);
    }
  };

  const handleDeleteCollection = async (id: string) => {
    await dbService.deleteCollection(id, user.id);
    if (selectedCollectionId === id) setSelectedCollectionId('all');
    setConfirmDeleteCollId(null);
    await onRefreshData();
    setStatusMessage('Study collection removed. Items remain in All Workspace Items.');
  };

  const handleDeleteCalc = async (id: string) => {
    await dbService.deleteCalculation(id);
    await onRefreshData();
  };

  const handleDeleteGraph = async (id: string) => {
    await dbService.deleteGraph(id);
    await onRefreshData();
  };

  const handleExportProject = async (collectionId?: string) => {
    const bundle = await dbService.exportProjectBundle(user.id, collectionId, !collectionId);
    const name = bundle.collection
      ? `mathsphere-${bundle.collection.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`
      : 'mathsphere-workspace-backup.json';
    exportProjectJson(bundle, name);
    setStatusMessage('Exported project bundle as JSON.');
  };

  const handleImportProject = async (file: File) => {
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const counts = await dbService.importProjectBundle(user.id, parsed, { mode: 'merge' });
      if (counts.preferencesRestored && counts.updatedPreferences) {
        await onUpdateUser({ ...user, preferences: counts.updatedPreferences });
      }
      await onRefreshData();
      setStatusMessage(
        `Imported ${counts.collectionsAdded} collection(s), ${counts.calculationsAdded} calculation(s), ${counts.graphsAdded} graph(s), and ${counts.notesAdded} note(s).`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? `Import error: ${err.message}` : 'Invalid JSON project file.');
    } finally {
      setImporting(false);
    }
  };

  const completionPct = Math.round((progress.completedTopicIds.length / LEARNING_TOPICS.length) * 100);

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 space-y-8">
      {/* Header & Global Search */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user.academicLevel} · {calculations.length} saved calculations · {graphs.length} saved graphs · {notes.length} notes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search history, graphs, formulas..."
              className="w-full rounded-lg border border-violet-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportProject(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-violet-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-violet-700" />
            <span>{importing ? 'Importing...' : 'Import JSON'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportProject()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-violet-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-violet-700" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center justify-between rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-medium text-violet-900">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-violet-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {matchingFormulas.length > 0 && (
        <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4">
          <div className="text-xs font-semibold text-violet-800">
            Matching Formula References ({matchingFormulas.length})
          </div>
          <div className="mt-2 flex flex-wrap gap-3">
            {matchingFormulas.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onNavigate('learn')}
                className="rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-violet-400 cursor-pointer"
              >
                {f.name} · {f.category}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Favorite Tools & Learning Progress Strip */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-xl border border-violet-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Mathematics Workspace Tools
            </h2>
            <span className="text-xs text-slate-500">Click star to pin favorites</span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {(Object.keys(MODULE_META) as WorkspaceModuleId[]).map((modId) => {
              const meta = MODULE_META[modId];
              const Icon = meta.icon;
              const isFav = user.preferences.favoriteTools.includes(modId);
              return (
                <div
                  key={modId}
                  className={`flex flex-col justify-between rounded-lg border p-3.5 transition-colors ${
                    isFav ? 'border-violet-300 bg-violet-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenModule(modId)}
                      className="flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Icon className="h-4 w-4 text-indigo-600 shrink-0" />
                      <span className="text-sm font-semibold text-slate-900 hover:text-violet-700">
                        {meta.label}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Favorite ${meta.label}`}
                      onClick={() => void toggleFavoriteTool(modId)}
                      className="text-slate-400 hover:text-amber-500 cursor-pointer"
                    >
                      <Star className={`h-4 w-4 ${isFav ? 'fill-amber-400 text-amber-500' : ''}`} />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">{meta.shortDesc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Learning Progress Card */}
        <div className="lg:col-span-4 rounded-xl border border-violet-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950">
                Learning Progress
              </h2>
              <span className="font-mono text-sm font-bold text-violet-700 tabular-nums">
                {completionPct}%
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-violet-100">
              <div
                className="h-full bg-indigo-600 transition-all"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-violet-100 py-3 text-center">
              <div>
                <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {progress.completedTopicIds.length}/{LEARNING_TOPICS.length}
                </div>
                <div className="text-[11px] text-slate-500">Topics</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {progress.solvedProblemIds.length}
                </div>
                <div className="text-[11px] text-slate-500">Problems</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {progress.quizAttempts.length}
                </div>
                <div className="text-[11px] text-slate-500">Quizzes</div>
              </div>
            </div>

            {progress.quizAttempts.length > 0 && (
              <div className="mt-3 text-xs text-slate-600">
                Latest quiz:{' '}
                <span className="font-mono font-semibold text-indigo-700">
                  {progress.quizAttempts[progress.quizAttempts.length - 1].score}/
                  {progress.quizAttempts[progress.quizAttempts.length - 1].total}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-violet-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            <span>Continue Learning Modules</span>
          </button>
        </div>
      </div>

      {/* Study Collections & Saved Graphs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Study Collections */}
        <div className="lg:col-span-5 rounded-xl border border-violet-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Study Collections
            </h2>
            <button
              type="button"
              onClick={() => setShowNewColl((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-indigo-800 cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>New Collection</span>
            </button>
          </div>

          {showNewColl && (
            <div className="mt-4 space-y-2.5 rounded-lg border border-violet-200 bg-violet-50/50 p-3.5">
              {collError && (
                <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-800">
                  {collError}
                </div>
              )}
              <input
                type="text"
                placeholder="Collection name (e.g., Linear Algebra Midterm)"
                value={newCollName}
                onChange={(e) => {
                  setNewCollName(e.target.value);
                  if (collError) setCollError(null);
                }}
                className="w-full rounded-md border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <select
                  value={newCollSubject}
                  onChange={(e) => setNewCollSubject(e.target.value)}
                  className="rounded-md border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="Calculus">Calculus</option>
                  <option value="Algebra">Algebra</option>
                  <option value="Linear Algebra">Linear Algebra</option>
                  <option value="Statistics">Statistics</option>
                  <option value="General">General</option>
                </select>
                <input
                  type="text"
                  placeholder="Short description"
                  value={newCollDesc}
                  onChange={(e) => setNewCollDesc(e.target.value)}
                  className="flex-1 min-w-36 rounded-md border border-violet-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewColl(false);
                    setCollError(null);
                  }}
                  className="rounded-md px-3 py-1 text-xs text-slate-600 hover:bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={creatingColl}
                  onClick={() => void handleCreateCollection()}
                  className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  {creatingColl ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => setSelectedCollectionId('all')}
              className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                selectedCollectionId === 'all'
                  ? 'border-violet-400 bg-violet-50 font-semibold text-violet-900'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>All Workspace Items</span>
              <span className="font-mono tabular-nums">
                {calculations.length + graphs.length}
              </span>
            </button>

            {collections.map((c) => (
              <div
                key={c.id}
                className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
                  selectedCollectionId === c.id
                    ? 'border-violet-400 bg-violet-50 text-violet-950'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCollectionId(c.id)}
                  className="flex-1 text-left cursor-pointer min-w-0"
                >
                  <div className="font-semibold truncate">{c.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {c.subject} · {c.description}
                  </div>
                </button>
                  <div className="ml-2 flex items-center gap-1.5 shrink-0">
                    {confirmDeleteCollId === c.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteCollection(c.id)}
                          className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCollId(null)}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          title="Export collection JSON"
                          onClick={() => void handleExportProject(c.id)}
                          className="rounded p-1 text-slate-500 hover:bg-white hover:text-violet-700 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete collection"
                          onClick={() => setConfirmDeleteCollId(c.id)}
                          className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
              </div>
            ))}
          </div>
        </div>

        {/* Saved Graphs */}
        <div className="lg:col-span-7 rounded-xl border border-violet-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Saved Graphs ({filteredGraphs.length})
            </h2>
            <button
              type="button"
              onClick={() => onOpenModule('graphing')}
              className="text-xs font-semibold text-violet-700 hover:text-indigo-800 cursor-pointer"
            >
              + New Graph
            </button>
          </div>

          {filteredGraphs.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-violet-200 py-10 px-4 text-center">
              <p className="text-sm text-slate-600">No saved graphs match the current filter.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {(q || selectedCollectionId !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCollectionId('all');
                    }}
                    className="rounded-lg border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50 cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenModule('graphing')}
                  className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  Open Graphing Calculator
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-violet-100">
              {filteredGraphs.map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{g.title}</div>
                    <div className="mt-0.5 font-mono text-xs text-slate-500 truncate">
                      {g.equations.map((eq) => eq.expression).join(' | ')}
                    </div>
                    {g.collectionId && collectionNameMap.has(g.collectionId) && (
                      <div className="mt-0.5 text-[11px] font-medium text-violet-700">
                        Collection: {collectionNameMap.get(g.collectionId)}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenModule('graphing', { graph: g })}
                      className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete graph"
                      onClick={() => void handleDeleteGraph(g.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Calculations & Calculation History */}
      <div className="rounded-xl border border-violet-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-violet-100 pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">
              Calculation History ({filteredCalculations.length})
            </h2>
            <p className="text-xs text-slate-500">
              Click any entry to reload it in its mathematical lab, or export your log.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value as WorkspaceModuleId | 'all')}
              className="rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">All Modules</option>
              <option value="scientific">Scientific Calculator</option>
              <option value="equations">Equation Solver</option>
              <option value="linear-algebra">Linear Algebra</option>
              <option value="calculus">Calculus Lab</option>
              <option value="statistics">Statistics Lab</option>
            </select>

            <button
              type="button"
              disabled={filteredCalculations.length === 0}
              onClick={() => exportCalculationsAsText(filteredCalculations)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-violet-50 disabled:opacity-50 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-violet-700" />
              <span>Export TXT</span>
            </button>

            <button
              type="button"
              disabled={filteredCalculations.length === 0}
              onClick={() => exportCalculationsAsPDF(filteredCalculations)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {filteredCalculations.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 space-y-3">
            <p>
              No calculation records match the current filter. Run expressions in the labs to log history here.
            </p>
            {(q || historyFilter !== 'all' || selectedCollectionId !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setHistoryFilter('all');
                  setSelectedCollectionId('all');
                }}
                className="rounded-lg border border-violet-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-violet-100 text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Title &amp; Module</th>
                  <th className="py-2.5 pr-4 font-medium">Expression</th>
                  <th className="py-2.5 pr-4 font-medium">Result</th>
                  <th className="py-2.5 pr-4 font-medium">Type</th>
                  <th className="py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-50">
                {filteredCalculations.slice(0, 25).map((rec) => (
                  <tr key={rec.id} className="hover:bg-violet-50/30">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900">{rec.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {MODULE_META[rec.module]?.label ?? rec.module} ·{' '}
                        {new Date(rec.createdAt).toLocaleDateString()}
                        {rec.collectionId && collectionNameMap.has(rec.collectionId)
                          ? ` · ${collectionNameMap.get(rec.collectionId)}`
                          : ''}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-700 max-w-xs truncate">
                      {rec.expression}
                    </td>
                    <td className="py-3 pr-4 font-mono font-semibold text-violet-800 tabular-nums">
                      {rec.result}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      {rec.isExact ? 'Exact' : 'Numerical Approx.'}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenModule(rec.module, { expr: rec.expression })}
                        className="mr-2 font-semibold text-indigo-600 hover:underline cursor-pointer"
                      >
                        Reload
                      </button>
                      <button
                        type="button"
                        aria-label="Delete calculation"
                        onClick={() => void handleDeleteCalc(rec.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="inline h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

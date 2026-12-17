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

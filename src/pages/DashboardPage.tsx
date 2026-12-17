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

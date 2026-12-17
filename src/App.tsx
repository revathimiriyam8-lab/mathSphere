import { useCallback, useEffect, useState } from 'react';
import { authService } from './lib/auth';
import { dbService } from './lib/db';
import { exportProjectJson } from './lib/exportUtils';
import { LandingPage } from './pages/LandingPage';
import { AuthPages } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { LearningPage } from './pages/LearningPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { ScientificCalculator } from './modules/ScientificCalculator';
import { GraphingCalculator } from './modules/GraphingCalculator';
import { EquationSolver } from './modules/EquationSolver';
import { LinearAlgebraLab } from './modules/LinearAlgebraLab';
import { CalculusLab } from './modules/CalculusLab';
import { StatisticsLab } from './modules/StatisticsLab';
import type {
  AppRoute,
  CalculationRecord,
  LearningProgress,
  LocalSession,
  LocalUser,
  SavedGraph,
  StudyCollection,
  StudyNote,
  WorkspaceModuleId,
} from './types/math';

const PROTECTED_ROUTES: AppRoute[] = ['dashboard', 'workspace', 'learn', 'settings'];
const AUTH_ROUTES: AppRoute[] = ['login', 'register'];

function parseHashRoute(): { route: AppRoute; module: WorkspaceModuleId } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === 'login') return { route: 'login', module: 'scientific' };
  if (hash === 'register') return { route: 'register', module: 'scientific' };
  if (hash === 'dashboard') return { route: 'dashboard', module: 'scientific' };
  if (hash === 'learn') return { route: 'learn', module: 'scientific' };
  if (hash === 'settings') return { route: 'settings', module: 'scientific' };
  if (hash.startsWith('workspace')) {
    const mod = hash.split('/')[1] as WorkspaceModuleId | undefined;
    const valid: WorkspaceModuleId[] = [
      'scientific',
      'graphing',
      'equations',
      'linear-algebra',
      'calculus',
      'statistics',
    ];
    return {
      route: 'workspace',
      module: mod && valid.includes(mod) ? mod : 'scientific',
    };
  }
  return { route: 'landing', module: 'scientific' };
}

export default function App() {
  const initial = parseHashRoute();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [activeModule, setActiveModule] = useState<WorkspaceModuleId>(initial.module);
  const [pendingRoute, setPendingRoute] = useState<AppRoute | null>(null);
  const [pendingModule, setPendingModule] = useState<WorkspaceModuleId | null>(null);
  const [redirectNotice, setRedirectNotice] = useState<string | undefined>(undefined);

  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<LocalUser | null>(null);
  const [currentSession, setCurrentSession] = useState<LocalSession | null>(null);

  // User IndexedDB Workspace State
  const [calculations, setCalculations] = useState<CalculationRecord[]>([]);
  const [graphs, setGraphs] = useState<SavedGraph[]>([]);
  const [collections, setCollections] = useState<StudyCollection[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [progress, setProgress] = useState<LearningProgress>({
    userId: '',
    completedTopicIds: [],
    solvedProblemIds: [],
    quizAttempts: [],
    updatedAt: '',
  });

  // Contextual Launch Payloads
  const [presetExpr, setPresetExpr] = useState<string | undefined>(undefined);
  const [presetGraph, setPresetGraph] = useState<SavedGraph | undefined>(undefined);

  const loadUserData = useCallback(async (userId: string) => {
    const [calcs, savedGraphs, colls, savedNotes, prog] = await Promise.all([
      dbService.getCalculations(userId),
      dbService.getGraphs(userId),
      dbService.getCollections(userId),
      dbService.getNotes(userId),
      dbService.getLearningProgress(userId),
    ]);
    setCalculations(calcs);
    setGraphs(savedGraphs);
    setCollections(colls);
    setNotes(savedNotes);
    setProgress(prog);
  }, []);

  const expireCurrentSession = useCallback(async () => {
    await authService.logout();
    setCurrentUser(null);
    setCurrentSession(null);
    setCalculations([]);
    setGraphs([]);
    setCollections([]);
    setNotes([]);
    setRedirectNotice('Your local session has expired. Please sign in again.');
    setRoute('login');
    window.location.hash = '#/login';
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await authService.ensureDemoUser();
        const restored = await authService.restoreSession();
        if (!mounted) return;
        if (restored.status === 'valid') {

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
          setCurrentUser(restored.user);
          setCurrentSession(restored.session);
          await loadUserData(restored.user.id);
          if (AUTH_ROUTES.includes(initial.route)) {
            setRoute('dashboard');
            window.location.hash = '#/dashboard';
          }
        } else {
          if (restored.status === 'expired') {
            setPendingRoute(
              PROTECTED_ROUTES.includes(initial.route) ? initial.route : 'dashboard'
            );
            if (initial.route === 'workspace') setPendingModule(initial.module);
            setRedirectNotice('Your previous local session expired. Please sign in again.');
            setRoute('login');
            window.location.hash = '#/login';
          } else if (PROTECTED_ROUTES.includes(initial.route)) {
            setPendingRoute(initial.route);
            if (initial.route === 'workspace') setPendingModule(initial.module);
            setRedirectNotice('Sign in or use the demo student account to access the mathematical workspace.');
            setRoute('login');
            window.location.hash = '#/login';
          }
        }
      } finally {
        if (mounted) setAuthLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadUserData, initial.route, initial.module]);

  // Continuous session expiry watcher (periodic + window focus/visibility)
  useEffect(() => {
    if (!currentSession) return;
    const checkExpiry = () => {
      const exp = new Date(currentSession.expiresAt).getTime();
      if (Number.isFinite(exp) && Date.now() >= exp) {
        void expireCurrentSession();
      }
    };
    const interval = window.setInterval(checkExpiry, 15_000);
    window.addEventListener('focus', checkExpiry);
    document.addEventListener('visibilitychange', checkExpiry);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', checkExpiry);
      document.removeEventListener('visibilitychange', checkExpiry);
    };
  }, [currentSession, expireCurrentSession]);

  const navigate = useCallback(
    (target: AppRoute, mod?: WorkspaceModuleId) => {
      // Check active session expiry before protected navigation
      if (currentSession) {
        const exp = new Date(currentSession.expiresAt).getTime();
        if (Number.isFinite(exp) && Date.now() >= exp) {
          if (PROTECTED_ROUTES.includes(target)) {
            setPendingRoute(target);
            if (mod) setPendingModule(mod);
          }
          void expireCurrentSession();
          return;
        }
      }

      if (PROTECTED_ROUTES.includes(target) && !currentUser) {
        setPendingRoute(target);
        if (mod) setPendingModule(mod);
        setRedirectNotice('Please sign in to access the MathSphere workspace.');
        setRoute('login');
        window.location.hash = '#/login';
        return;
      }

      if (AUTH_ROUTES.includes(target) && currentUser) {
        setRedirectNotice(undefined);
        setRoute('dashboard');
        window.location.hash = '#/dashboard';
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      setRedirectNotice(undefined);
      setRoute(target);
      if (mod) setActiveModule(mod);

      if (target === 'landing') window.location.hash = '#/';
      else if (target === 'workspace') {
        window.location.hash = `#/workspace/${mod || activeModule}`;
      } else {
        window.location.hash = `#/${target}`;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [currentUser, currentSession, activeModule, expireCurrentSession]
  );

  // Sync browser back/forward hash changes & enforce protected + auth routes
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      if (PROTECTED_ROUTES.includes(parsed.route) && !currentUser) {
        setPendingRoute(parsed.route);
        if (parsed.route === 'workspace') setPendingModule(parsed.module);
        setRedirectNotice('Sign in required for workspace routes.');
        setRoute('login');
        window.location.hash = '#/login';
        return;
      }
      if (AUTH_ROUTES.includes(parsed.route) && currentUser) {
        setRoute('dashboard');
        window.location.hash = '#/dashboard';
        return;
      }
      setRoute(parsed.route);
      if (parsed.route === 'workspace') setActiveModule(parsed.module);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [currentUser]);

  const handleAuthenticated = async (user: LocalUser, session: LocalSession) => {
    setCurrentUser(user);
    setCurrentSession(session);
    setRedirectNotice(undefined);
    await loadUserData(user.id);
    const destination =
      pendingRoute && PROTECTED_ROUTES.includes(pendingRoute) ? pendingRoute : 'dashboard';
    const targetMod = pendingModule || activeModule;
    if (pendingModule) setActiveModule(pendingModule);
    setPendingRoute(null);
    setPendingModule(null);
    setRoute(destination);
    window.location.hash =
      destination === 'workspace' ? `#/workspace/${targetMod}` : `#/${destination}`;
  };

  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    setCurrentSession(null);
    setCalculations([]);
    setGraphs([]);
    setCollections([]);
    setNotes([]);
    setPendingRoute(null);
    setPendingModule(null);
    setRoute('landing');
    window.location.hash = '#/';
  };

  const handleOpenModule = (
    mod: WorkspaceModuleId,
    payload?: { expr?: string; graph?: SavedGraph }
  ) => {
    setPresetExpr(payload?.expr);
    setPresetGraph(payload?.graph);
    navigate('workspace', mod);
  };

  const handleSaveCalculation = async (
    record: Omit<CalculationRecord, 'id' | 'userId' | 'createdAt'>
  ) => {
    if (!currentUser) return;
    await dbService.saveCalculation({
      ...record,
      id: `calc_${crypto.randomUUID()}`,
      userId: currentUser.id,
      createdAt: new Date().toISOString(),
    });
    await loadUserData(currentUser.id);
  };

  const handleDeleteCalculation = async (id: string) => {
    if (!currentUser) return;
    await dbService.deleteCalculation(id);
    await loadUserData(currentUser.id);
  };

  const handleSaveGraph = async (
    graphInput: Omit<SavedGraph, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const existing = graphInput.id ? graphs.find((g) => g.id === graphInput.id) : undefined;
    await dbService.saveGraph({
      ...graphInput,
      id: graphInput.id || `graph_${crypto.randomUUID()}`,
      userId: currentUser.id,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
    await loadUserData(currentUser.id);
  };

  const handleUpdateUser = async (updated: LocalUser) => {
    const saved = await authService.updateUser(updated);
    setCurrentUser(saved);
  };

  const handleExportWorkspaceJson = async () => {
    if (!currentUser) return;
    const bundle = await dbService.exportProjectBundle(currentUser.id, undefined, true);
    exportProjectJson(bundle, 'mathsphere-project.json');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white text-sm font-medium text-violet-800">
        Initializing MathSphere local workspace...
      </div>
    );
  }

  if (route === 'landing') {
    return (
      <LandingPage
        currentUser={currentUser}
        onNavigate={(r, mod) => navigate(r, mod)}
      />
    );
  }

  if (route === 'login' || route === 'register') {
    return (
      <AuthPages
        mode={route}
        redirectNotice={redirectNotice}
        onNavigate={(r) => navigate(r)}
        onAuthenticated={(u, s) => void handleAuthenticated(u, s)}
      />
    );
  }

  // Guard protected routes cleanly
  if (!currentUser || !currentSession) {
    return (
      <AuthPages
        mode="login"
        redirectNotice={redirectNotice || 'Sign in required to access the MathSphere workspace.'}
        onNavigate={(r) => navigate(r)}
        onAuthenticated={(u, s) => void handleAuthenticated(u, s)}
      />
    );
  }

  return (
    <WorkspaceShell
      user={currentUser}
      route={route}
      activeModule={activeModule}
      onNavigate={(r) => navigate(r)}
      onSelectModule={(mod) => handleOpenModule(mod)}
      onExportWorkspaceJson={() => void handleExportWorkspaceJson()}
      onLogout={() => void handleLogout()}
    >
      {route === 'dashboard' && (
        <DashboardPage
          user={currentUser}
          calculations={calculations}
          graphs={graphs}
          collections={collections}
          notes={notes}
          progress={progress}
          onRefreshData={() => loadUserData(currentUser.id)}
          onUpdateUser={handleUpdateUser}
          onOpenModule={handleOpenModule}
          onNavigate={(r) => navigate(r)}
        />
      )}

      {route === 'learn' && (
        <LearningPage
          user={currentUser}
          progress={progress}
          notes={notes}
          collections={collections}
          onProgressChange={async (next) => {
            await dbService.saveLearningProgress(next);
            setProgress(next);
          }}
          onRefreshNotes={() => loadUserData(currentUser.id)}
          onOpenInLab={(mod, expr) => handleOpenModule(mod, { expr })}
        />
      )}

      {route === 'settings' && (
        <SettingsPage
          user={currentUser}
          currentSession={currentSession}
          onUserUpdated={(u) => setCurrentUser(u)}
          onSessionUpdated={(s) => setCurrentSession(s)}
          onRefreshData={() => loadUserData(currentUser.id)}
          onLoggedOut={() => {
            setCurrentUser(null);
            setCurrentSession(null);
            navigate('landing');
          }}
        />
      )}

      {route === 'workspace' && (
        <div className="mx-auto max-w-7xl">
          {activeModule === 'scientific' && (
            <ScientificCalculator
              user={currentUser}
              initialExpr={presetExpr}
              history={calculations}
              collections={collections}
              onSaveCalculation={handleSaveCalculation}
              onDeleteCalculation={handleDeleteCalculation}
            />
          )}

          {activeModule === 'graphing' && (
            <GraphingCalculator
              user={currentUser}
              initialGraph={presetGraph}
              initialExpr={presetExpr}
              collections={collections}
              onSaveGraph={handleSaveGraph}
            />
          )}

          {activeModule === 'equations' && (
            <EquationSolver
              initialExpr={presetExpr}
              collections={collections}
              onSaveCalculation={handleSaveCalculation}
            />
          )}

          {activeModule === 'linear-algebra' && (
            <LinearAlgebraLab
              collections={collections}
              onSaveCalculation={handleSaveCalculation}
            />
          )}

          {activeModule === 'calculus' && (
            <CalculusLab
              initialExpr={presetExpr}
              collections={collections}
              onSaveCalculation={handleSaveCalculation}
            />
          )}

          {activeModule === 'statistics' && (
            <StatisticsLab
              collections={collections}
              onSaveCalculation={handleSaveCalculation}
            />
          )}
        </div>
      )}
    </WorkspaceShell>
  );
}

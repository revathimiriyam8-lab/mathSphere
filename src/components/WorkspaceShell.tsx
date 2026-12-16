import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  Calculator,
  Download,
  FunctionSquare,
  Grid2X2,
  Home,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Settings,
  Sigma,
  TrendingUp,
  X,
} from 'lucide-react';
import type { AppRoute, LocalUser, WorkspaceModuleId } from '../types/math';

interface WorkspaceShellProps {
  user: LocalUser;
  route: AppRoute;
  activeModule: WorkspaceModuleId;
  onNavigate: (route: AppRoute) => void;
  onSelectModule: (mod: WorkspaceModuleId) => void;
  onExportWorkspaceJson: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const LAB_NAV: { id: WorkspaceModuleId; label: string; icon: typeof Calculator }[] = [
  { id: 'scientific', label: 'Scientific Calculator', icon: Calculator },
  { id: 'graphing', label: 'Graphing Calculator', icon: LineChart },
  { id: 'equations', label: 'Equation Solver', icon: FunctionSquare },
  { id: 'linear-algebra', label: 'Linear Algebra', icon: Grid2X2 },
  { id: 'calculus', label: 'Calculus Lab', icon: Sigma },
  { id: 'statistics', label: 'Statistics Lab', icon: TrendingUp },
];

export function WorkspaceShell({
  user,
  route,
  activeModule,
  onNavigate,
  onSelectModule,
  onExportWorkspaceJson,
  onLogout,
  children,
}: WorkspaceShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageLabel =
    route === 'dashboard'
      ? 'Dashboard'
      : route === 'learn'
      ? 'Learning Environment'
      : route === 'settings'
      ? 'Profile & Session Settings'
      : LAB_NAV.find((l) => l.id === activeModule)?.label || 'Workspace';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-violet-200 px-3 py-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-lg font-bold tracking-tight text-indigo-950 cursor-pointer"
          >
            MathSphere
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-500 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Overview Links */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400">
            Workspace Overview
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate('dashboard');
              setMobileOpen(false);
            }}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              route === 'dashboard'
                ? 'bg-violet-100 text-violet-950'
                : 'text-slate-600 hover:bg-violet-50 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigate('learn');
              setMobileOpen(false);
            }}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              route === 'learn'
                ? 'bg-violet-100 text-violet-950'
                : 'text-slate-600 hover:bg-violet-50 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>Learning Lab</span>
          </button>
        </div>

        {/* Mathematical Modules */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400">
            Mathematics Modules
          </div>
          {LAB_NAV.map((item) => {
            const Icon = item.icon;
            const active = route === 'workspace' && activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectModule(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-700 hover:bg-violet-50 hover:text-indigo-950'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-violet-700'}`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Account & Utility */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400">Account</div>
          <button
            type="button"
            onClick={() => {
              onNavigate('settings');
              setMobileOpen(false);
            }}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              route === 'settings'
                ? 'bg-violet-100 text-violet-950'
                : 'text-slate-600 hover:bg-violet-50 hover:text-slate-900'
            }`}
          >
            <Settings className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>Settings &amp; Sessions</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-violet-50 hover:text-slate-900 cursor-pointer"
          >
            <Home className="h-4 w-4 text-slate-500 shrink-0" />
            <span>Landing Page</span>
          </button>
        </div>
      </div>

      {/* User & Sign Out */}
      <div className="border-t border-violet-100 pt-4 space-y-3 px-2">
        <div>
          <div className="text-xs font-semibold text-slate-900 truncate">{user.name}</div>
          <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
          <div className="mt-1 text-[10px] font-medium text-violet-700">
            Local Demo Auth · IndexedDB
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-violet-50/35 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-violet-200 bg-white/95 backdrop-blur-sm px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-violet-200 p-1.5 text-slate-700 lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="hidden sm:inline">MathSphere Lab</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display text-sm font-semibold text-slate-950 truncate">
                {pageLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onExportWorkspaceJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-violet-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-violet-700" />
              <span className="sm:hidden">Export JSON</span>
              <span className="hidden sm:inline">Export Project JSON</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

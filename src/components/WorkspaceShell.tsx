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

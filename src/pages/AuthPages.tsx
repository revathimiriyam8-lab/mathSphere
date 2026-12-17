import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Info, Lock, UserPlus } from 'lucide-react';
import { authService } from '../lib/auth';
import type { AppRoute, LocalSession, LocalUser } from '../types/math';

interface AuthPagesProps {
  mode: 'login' | 'register';
  redirectNotice?: string;
  onNavigate: (route: AppRoute) => void;
  onAuthenticated: (user: LocalUser, session: LocalSession) => void;
}

export function AuthPages({ mode, redirectNotice, onNavigate, onAuthenticated }: AuthPagesProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [academicLevel, setAcademicLevel] = useState<LocalUser['academicLevel']>('Undergraduate');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setError(null);
  }, [mode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await authService.login(email, password);
        onAuthenticated(res.user, res.session);
      } else {
        if (name.trim().length < 2) {
          throw new Error('Display name must be at least 2 characters.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const res = await authService.register({ name, email, password, academicLevel });
        onAuthenticated(res.user, res.session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await authService.loginAsDemo();
      onAuthenticated(res.user, res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start demo session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-math-grid flex flex-col justify-center px-6 py-12">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-violet-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to MathSphere</span>
        </button>

        <div className="mt-6 rounded-xl border border-violet-200 bg-white p-8">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xl font-bold text-indigo-950">MathSphere</span>
            <span className="text-xs font-medium text-violet-700">
              Local Demonstration Auth
            </span>
          </div>

          <h1 className="mt-4 font-display text-2xl font-bold text-slate-950">
            {mode === 'login' ? 'Sign in to your lab' : 'Create a local lab account'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login'
              ? 'Access your saved graphs, calculation history, and study collections.'
              : 'Set up your personal mathematics workspace stored locally in IndexedDB.'}
          </p>

          {/* Clear Demonstration-Only Auth Notice */}
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs leading-relaxed text-indigo-950">
            <Info className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
            <div>
              <strong className="font-semibold">Demonstration-only local authentication:</strong> Accounts and sessions are stored strictly in your browser’s IndexedDB with zero external servers or cloud transmission.
            </div>
          </div>

          {redirectNotice && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              {redirectNotice}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Emmy Noether"

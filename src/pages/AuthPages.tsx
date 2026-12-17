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
                    className="mt-1 w-full rounded-lg border border-violet-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Academic Level</label>
                  <select
                    value={academicLevel}
                    onChange={(e) => setAcademicLevel(e.target.value as LocalUser['academicLevel'])}
                    className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                  >
                    <option value="High School">High School</option>
                    <option value="Undergraduate">Undergraduate</option>
                    <option value="Graduate">Graduate</option>
                    <option value="Educator">Educator</option>
                    <option value="Researcher">Researcher</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Email Address</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
                className="mt-1 w-full rounded-lg border border-violet-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-violet-200 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-violet-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="mt-1 w-full rounded-lg border border-violet-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {mode === 'login' ? <Lock className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              <span>{loading ? 'Processing...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>

          <div className="mt-5 border-t border-violet-100 pt-5">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-60 transition-colors cursor-pointer"
            >
              Use Demo Student Account (Ada Lovelace)
            </button>
            <p className="mt-2 text-center font-mono text-[11px] text-slate-500">
              Demo credentials: demo@mathsphere.edu · mathsphere2026
            </p>
          </div>

          <div className="mt-6 text-center text-sm text-slate-600">
            {mode === 'login' ? (
              <>
                New to MathSphere?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="font-semibold text-violet-700 hover:underline cursor-pointer"
                >
                  Create local account
                </button>
              </>
            ) : (
              <>
                Already have a local account?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="font-semibold text-violet-700 hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

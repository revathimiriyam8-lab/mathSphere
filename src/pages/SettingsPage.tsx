import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Download,
  KeyRound,
  Laptop,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { authService, DEFAULT_SESSION_TIMEOUT_MINUTES } from '../lib/auth';
import { dbService } from '../lib/db';
import { exportProjectJson } from '../lib/exportUtils';
import type { AngleMode, LocalSession, LocalUser } from '../types/math';

interface SettingsPageProps {
  user: LocalUser;
  currentSession: LocalSession;
  onUserUpdated: (user: LocalUser) => void;
  onSessionUpdated: (session: LocalSession) => void;
  onRefreshData: () => Promise<void>;
  onLoggedOut: () => void;
}

export function SettingsPage({
  user,
  currentSession,
  onUserUpdated,
  onSessionUpdated,
  onRefreshData,
  onLoggedOut,
}: SettingsPageProps) {
  const [name, setName] = useState(user.name);
  const [academicLevel, setAcademicLevel] = useState(user.academicLevel);
  const [angleMode, setAngleMode] = useState<AngleMode>(user.preferences.angleMode);
  const [precision, setPrecision] = useState<number>(user.preferences.precision);
  const [showGrid, setShowGrid] = useState<boolean>(user.preferences.showGrid);
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState<number>(
    user.preferences.sessionTimeoutMinutes ?? DEFAULT_SESSION_TIMEOUT_MINUTES
  );

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [sessions, setSessions] = useState<LocalSession[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [pendingRestoreRaw, setPendingRestoreRaw] = useState<unknown | null>(null);
  const [pendingRestoreName, setPendingRestoreName] = useState<string>('');
  const [restoring, setRestoring] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(user.name);
    setAcademicLevel(user.academicLevel);
    setAngleMode(user.preferences.angleMode);
    setPrecision(user.preferences.precision);
    setShowGrid(user.preferences.showGrid);
    setSessionTimeoutMinutes(
      user.preferences.sessionTimeoutMinutes ?? DEFAULT_SESSION_TIMEOUT_MINUTES
    );
  }, [user]);

  const loadSessions = async () => {
    const list = await dbService.getSessionsForUser(user.id);
    setSessions(list);
  };

  useEffect(() => {
    void loadSessions();
  }, [user.id, currentSession.id]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await authService.updateUser({
        ...user,
        name: trimmedName,
        academicLevel,
        preferences: {
          ...user.preferences,
          angleMode,
          precision,
          showGrid,
          sessionTimeoutMinutes,
        },
      });
      onUserUpdated(updated);
      const refreshedSession = await authService.refreshSessionExpiry(
        currentSession.id,
        sessionTimeoutMinutes
      );
      if (refreshedSession) {
        onSessionUpdated(refreshedSession);
      }
      await loadSessions();
      setMessage('Profile, lab preferences, and session expiry settings saved locally.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSavingPw(true);
    try {
      const updated = await authService.changePassword(user, currentPw, newPw);
      onUserUpdated(updated);
      setCurrentPw('');
      setNewPw('');
      setMessage('Local demonstration password updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    const wasCurrent = await authService.revokeSession(sessionId);
    if (wasCurrent) {
      onLoggedOut();
      return;
    }
    await loadSessions();
    setMessage('Local browser session revoked.');
  };

  const handleRevokeOtherSessions = async () => {
    await authService.revokeOtherSessions(user.id, currentSession.id);
    await loadSessions();
    setMessage('All other local browser sessions were signed out.');
  };

  const handleClearHistory = async () => {
    await dbService.clearCalculationsForUser(user.id);
    await onRefreshData();
    setConfirmClearHistory(false);
    setMessage('Calculation history cleared from IndexedDB.');
  };

  const handleFullBackup = async () => {
    const bundle = await dbService.exportProjectBundle(user.id, undefined, true);
    exportProjectJson(bundle, `mathsphere-backup-${new Date().toISOString().slice(0, 10)}.json`);
    setMessage('Complete workspace backup JSON downloaded (collections, calculations, graphs, notes, progress & preferences).');
  };

  const executeRestore = async (raw: unknown, mode: 'merge' | 'replace') => {
    setError(null);
    setMessage(null);
    setRestoring(true);
    try {
      const res = await dbService.importProjectBundle(user.id, raw, { mode });
      if (res.preferencesRestored && res.updatedPreferences) {
        onUserUpdated({ ...user, preferences: res.updatedPreferences });
      }
      await onRefreshData();
      setPendingRestoreRaw(null);
      setPendingRestoreName('');
      const parts = [
        `${res.collectionsAdded} collection(s)`,
        `${res.calculationsAdded} calculation(s)`,
        `${res.graphsAdded} graph(s)`,
        `${res.notesAdded} note(s)`,
      ];
      if (res.progressRestored) parts.push('learning progress');
      if (res.preferencesRestored) parts.push('preferences');
      setMessage(`Backup ${mode === 'replace' ? 'replaced' : 'merged'}: ${parts.join(', ')}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore backup JSON.');
    } finally {
      setRestoring(false);
    }
  };

  const handleSelectRestoreFile = async (file: File) => {
    setError(null);
    setMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (restoreMode === 'replace') {
        setPendingRestoreRaw(parsed);
        setPendingRestoreName(file.name);
      } else {
        await executeRestore(parsed, 'merge');
      }
    } catch (err) {
      setError(err instanceof Error ? `Invalid JSON file: ${err.message}` : 'Invalid backup file.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
          Profile, Preferences &amp; Sessions
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your demonstration-only local account, computation defaults, session expiry, and full workspace backups.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile & Computation Preferences */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-violet-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-violet-700" />
            <h2 className="font-display text-base font-semibold text-slate-950">
              Profile &amp; Lab Defaults
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Email (Local ID)</label>
            <input
              type="text"
              disabled
              value={user.email}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Display Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Academic Level</label>
              <select
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value as LocalUser['academicLevel'])}
                className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="High School">High School</option>
                <option value="Undergraduate">Undergraduate</option>
                <option value="Graduate">Graduate</option>
                <option value="Educator">Educator</option>
                <option value="Researcher">Researcher</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Default Angle Mode</label>
              <select
                value={angleMode}
                onChange={(e) => setAngleMode(e.target.value as AngleMode)}
                className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="RAD">Radians (RAD)</option>
                <option value="DEG">Degrees (DEG)</option>
                <option value="GRAD">Gradians (GRAD)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Local Session Expiry</label>
            <select
              value={sessionTimeoutMinutes}
              onChange={(e) => setSessionTimeoutMinutes(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value={15}>15 minutes</option>
              <option value={60}>1 hour</option>
              <option value={480}>8 hours (Standard)</option>
              <option value={1440}>24 hours</option>
              <option value={10080}>7 days</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700">
              <span>Significant Digits Precision</span>
              <span className="font-mono font-semibold text-violet-700 tabular-nums">{precision}</span>
            </div>
            <input
              type="range"
              min={4}
              max={12}
              step={1}
              value={precision}
              onChange={(e) => setPrecision(Number(e.target.value))}
              className="mt-2 w-full accent-violet-700"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
              className="h-4 w-4 rounded accent-violet-700"
            />
            <span>Show coordinate grids by default in graphing labs</span>
          </label>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {savingProfile ? 'Saving Preferences...' : 'Save Preferences'}
          </button>
        </form>

        {/* Password & Local Data Backup / Restore */}
        <div className="space-y-6">
          <form
            onSubmit={handleChangePassword}
            className="rounded-xl border border-violet-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-violet-700" />
              <h2 className="font-display text-base font-semibold text-slate-950">
                Change Local Password
              </h2>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 text-sm focus:border-violet-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 text-sm focus:border-violet-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-60 cursor-pointer"
            >
              {savingPw ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>

          <div className="rounded-xl border border-violet-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-base font-semibold text-slate-950">
                Backup, Restore &amp; Local Storage
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              Back up all collections, calculations, saved graphs, notes, learning progress, and preferences, or restore from an exported MathSphere JSON file.
            </p>

            <div className="rounded-lg border border-violet-100 bg-violet-50/40 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">Restore Mode</span>
                <div className="flex items-center gap-1 rounded-md bg-white p-0.5 border border-violet-200">
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreMode('merge');
                      setPendingRestoreRaw(null);
                    }}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      restoreMode === 'merge'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Merge with Existing
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestoreMode('replace')}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      restoreMode === 'replace'
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Replace Workspace
                  </button>
                </div>
              </div>

              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleSelectRestoreFile(file);
                  e.target.value = '';
                }}
              />

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleFullBackup()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-violet-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-violet-700" />
                  <span>Download Full Backup</span>
                </button>
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => restoreInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{restoring ? 'Restoring...' : 'Restore Backup JSON'}</span>
                </button>
              </div>

              {pendingRestoreRaw !== null && (
                <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 space-y-2">
                  <div className="font-semibold">
                    Confirm workspace replacement from "{pendingRestoreName}"
                  </div>
                  <p>
                    This replaces your current collections, graphs, calculations, and notes with the contents of this backup file.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => void executeRestore(pendingRestoreRaw, 'replace')}
                      className="rounded bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      {restoring ? 'Replacing...' : 'Yes, Replace Data'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingRestoreRaw(null);
                        setPendingRestoreName('');
                      }}
                      className="rounded border border-rose-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-violet-100 pt-3">
              {!confirmClearHistory ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearHistory(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Calculation History</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                  <span>Delete all saved calculation history?</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClearHistory(false)}
                      className="rounded border border-rose-200 bg-white px-2.5 py-1 font-medium text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleClearHistory()}
                      className="rounded bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Confirm Clear
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Active Sessions Table */}
      <div className="rounded-xl border border-violet-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-violet-700" />
            <h2 className="font-display text-base font-semibold text-slate-950">
              Session Management ({sessions.length})
            </h2>
          </div>

          {sessions.length > 1 && (
            <button
              type="button"
              onClick={() => void handleRevokeOtherSessions()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-violet-700" />
              <span>Sign Out Other Sessions</span>
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Demonstration sessions persisted locally in IndexedDB with automatic expiration checks. Revoking your current session logs you out.
        </p>

        <div className="mt-4 divide-y divide-violet-100">
          {sessions.map((s) => {
            const isCurrent = s.id === currentSession.id;
            return (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    {s.deviceLabel}{' '}
                    {isCurrent && (
                      <span className="ml-1.5 font-medium text-indigo-600">· Current Session</span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                    Started: {new Date(s.createdAt).toLocaleString()} · Expires:{' '}
                    {s.expiresAt ? new Date(s.expiresAt).toLocaleString() : 'Default'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRevokeSession(s.id)}
                  className="rounded-md border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                >
                  {isCurrent ? 'Sign Out' : 'Revoke'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

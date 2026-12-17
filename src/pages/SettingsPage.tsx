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

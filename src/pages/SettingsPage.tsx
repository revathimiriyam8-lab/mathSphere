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

import { dbService } from './db';
import type { LocalSession, LocalUser, UserPreferences } from '../types/math';

const ACTIVE_SESSION_KEY = 'mathsphere_active_session_id';
export const DEFAULT_SESSION_TIMEOUT_MINUTES = 480; // 8 hours

export const DEFAULT_PREFERENCES: UserPreferences = {
  angleMode: 'RAD',
  precision: 8,
  showGrid: true,
  favoriteTools: ['scientific', 'graphing', 'calculus'],
  sessionTimeoutMinutes: DEFAULT_SESSION_TIMEOUT_MINUTES,
};

export type SessionRestoreResult =
  | { status: 'valid'; user: LocalUser; session: LocalSession }
  | { status: 'expired' }
  | { status: 'none' };

export function isSessionExpired(session: LocalSession): boolean {
  if (!session.expiresAt) return false;
  const exp = new Date(session.expiresAt).getTime();
  return Number.isFinite(exp) && Date.now() >= exp;
}

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`mathsphere_demo_salt::${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return `fallback_${Math.abs(hash)}`;
}

function getDeviceLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Browser';
  if (ua.includes('Firefox')) return 'Firefox Local Browser';
  if (ua.includes('Edg')) return 'Edge Local Browser';
  if (ua.includes('Chrome')) return 'Chrome Local Browser';
  if (ua.includes('Safari')) return 'Safari Local Browser';
  return 'Web Browser Session';
}

export const authService = {
  async ensureDemoUser(): Promise<LocalUser> {
    const demoEmail = 'demo@mathsphere.edu';
    let user = await dbService.getUserByEmail(demoEmail);
    if (!user) {
      user = {
        id: 'user_demo_student',
        email: demoEmail,
        name: 'Ada Lovelace (Demo)',
        academicLevel: 'Undergraduate',
        passwordHash: await hashPassword('mathsphere2026'),
        createdAt: new Date().toISOString(),
        preferences: { ...DEFAULT_PREFERENCES },
      };
      await dbService.saveUser(user);
      await dbService.seedInitialUserData(user.id);
    }
    return user;
  },

  async register(params: {
    name: string;
    email: string;
    password: string;
    academicLevel: LocalUser['academicLevel'];
  }): Promise<{ user: LocalUser; session: LocalSession }> {
    const cleanEmail = params.email.toLowerCase().trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (params.name.trim().length < 2) {
      throw new Error('Display name must be at least 2 characters.');
    }
    if (params.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const existing = await dbService.getUserByEmail(cleanEmail);
    if (existing) {
      throw new Error('An account with this email already exists in local storage.');
    }

    const user: LocalUser = {
      id: `user_${crypto.randomUUID()}`,
      email: cleanEmail,
      name: params.name.trim(),
      academicLevel: params.academicLevel,
      passwordHash: await hashPassword(params.password),
      createdAt: new Date().toISOString(),
      preferences: { ...DEFAULT_PREFERENCES },
    };

    await dbService.saveUser(user);
    await dbService.seedInitialUserData(user.id);
    const session = await this.createSession(
      user.id,
      user.preferences.sessionTimeoutMinutes ?? DEFAULT_SESSION_TIMEOUT_MINUTES
    );
    return { user, session };
  },

  async login(email: string, password: string): Promise<{ user: LocalUser; session: LocalSession }> {
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail) {
      throw new Error('Please enter your email address.');
    }
    if (!password) {
      throw new Error('Please enter your password.');
    }
    const user = await dbService.getUserByEmail(cleanEmail);
    if (!user) {
      throw new Error('No local account found for that email.');
    }
    const candidateHash = await hashPassword(password);
    if (candidateHash !== user.passwordHash) {
      throw new Error('Incorrect password for this local account.');
    }
    const session = await this.createSession(

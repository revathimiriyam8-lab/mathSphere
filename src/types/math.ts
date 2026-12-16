export type WorkspaceModuleId =
  | 'scientific'
  | 'graphing'
  | 'equations'
  | 'linear-algebra'
  | 'calculus'
  | 'statistics';

export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'workspace'
  | 'learn'
  | 'settings';

export type AngleMode = 'RAD' | 'DEG' | 'GRAD';

export interface UserPreferences {
  angleMode: AngleMode;
  precision: number;
  showGrid: boolean;
  favoriteTools: WorkspaceModuleId[];
  sessionTimeoutMinutes?: number;
}

export interface LocalUser {
  id: string;
  email: string;
  name: string;
  academicLevel: 'High School' | 'Undergraduate' | 'Graduate' | 'Educator' | 'Researcher';
  passwordHash: string;
  createdAt: string;
  preferences: UserPreferences;
}

export interface LocalSession {
  id: string;
  userId: string;
  deviceLabel: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent?: boolean;
}

export interface CalculationRecord {
  id: string;
  userId: string;
  module: WorkspaceModuleId;
  title: string;
  expression: string;
  latex?: string;
  result: string;
  isExact: boolean;
  angleMode?: AngleMode;
  steps?: string[];
  collectionId?: string;
  createdAt: string;
}

export interface GraphEquationItem {
  id: string;
  type: 'cartesian' | 'parametric' | 'polar';
  expression: string;
  expressionY?: string; // for parametric y(t)
  color: string;
  visible: boolean;
  lineStyle: 'solid' | 'dash' | 'dot';
  tMin?: number;
  tMax?: number;

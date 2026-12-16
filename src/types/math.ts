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
}

export interface GraphParameterItem {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

export interface SavedGraph {
  id: string;
  userId: string;
  title: string;
  equations: GraphEquationItem[];
  parameters: GraphParameterItem[];
  xRange: [number, number];
  yRange: [number, number];
  collectionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudyCollection {
  id: string;
  userId: string;
  name: string;
  description: string;
  subject: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudyNote {
  id: string;
  userId: string;
  title: string;
  content: string;
  latexFormula?: string;
  topicId?: string;
  collectionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuizAttempt {
  topicId: string;
  score: number;
  total: number;
  completedAt: string;
}

export interface LearningProgress {
  userId: string;
  completedTopicIds: string[];
  solvedProblemIds: string[];
  quizAttempts: QuizAttempt[];
  updatedAt: string;
}

export interface ProjectExportBundle {
  format: 'mathsphere-project-v1' | 'mathsphere-backup-v1';
  exportedAt: string;
  collection?: StudyCollection;
  collections?: Omit<StudyCollection, 'userId'>[];
  calculations: Omit<CalculationRecord, 'userId'>[];
  graphs: Omit<SavedGraph, 'userId'>[];
  notes: Omit<StudyNote, 'userId'>[];
  learningProgress?: Omit<LearningProgress, 'userId'>;
  preferences?: UserPreferences;
}

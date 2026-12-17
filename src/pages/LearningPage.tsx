import { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FilePlus2,
  HelpCircle,
  Library,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { FORMULA_LIBRARY, LEARNING_TOPICS, type LearningTopic } from '../data/learningContent';
import { MathLatex } from '../components/MathLatex';
import { dbService } from '../lib/db';
import { checkMathAnswerEquivalence } from '../lib/mathEngine';
import type {
  LearningProgress,
  LocalUser,
  StudyCollection,
  StudyNote,
  WorkspaceModuleId,
} from '../types/math';

interface LearningPageProps {
  user: LocalUser;
  progress: LearningProgress;
  notes: StudyNote[];
  collections: StudyCollection[];
  onProgressChange: (next: LearningProgress) => Promise<void>;
  onRefreshNotes: () => Promise<void>;
  onOpenInLab: (module: WorkspaceModuleId, expr?: string) => void;
}

type LearnTab = 'topics' | 'practice' | 'quizzes' | 'formulas' | 'notes';

export function LearningPage({
  user,
  progress,
  notes,
  collections,
  onProgressChange,
  onRefreshNotes,
  onOpenInLab,
}: LearningPageProps) {
  const [activeTab, setActiveTab] = useState<LearnTab>('topics');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(LEARNING_TOPICS[0].id);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [formulaSearch, setFormulaSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Practice problem state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [hintsShown, setHintsShown] = useState<Record<string, boolean>>({});
  const [checkFeedback, setCheckFeedback] = useState<Record<string, { ok: boolean; msg: string }>>({});

  // Quiz state
  const [quizSelections, setQuizSelections] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<Record<string, boolean>>({});
  const [quizScores, setQuizScores] = useState<Record<string, { score: number; total: number }>>({});
  const [quizError, setQuizError] = useState<string | null>(null);

  // Notes state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteLatex, setNoteLatex] = useState('');
  const [noteCollectionId, setNoteCollectionId] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);

  const collectionMap = new Map(collections.map((c) => [c.id, c.name]));

  const activeTopic: LearningTopic =
    LEARNING_TOPICS.find((t) => t.id === selectedTopicId) ?? LEARNING_TOPICS[0];

  const isTopicCompleted = progress.completedTopicIds.includes(activeTopic.id);

  const toggleTopicComplete = async (topicId: string) => {
    const exists = progress.completedTopicIds.includes(topicId);
    const nextIds = exists
      ? progress.completedTopicIds.filter((id) => id !== topicId)
      : [...progress.completedTopicIds, topicId];
    await onProgressChange({
      ...progress,
      completedTopicIds: nextIds,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCheckProblem = async (
    probId: string,
    accepted: string[],
    explanation: string
  ) => {
    const raw = (answers[probId] || '').trim();
    if (!raw) {
      setCheckFeedback((prev) => ({
        ...prev,
        [probId]: { ok: false, msg: 'Please enter an answer before checking.' },
      }));
      return;
    }
    const isCorrect = checkMathAnswerEquivalence(raw, accepted);
    if (isCorrect) {
      setCheckFeedback((prev) => ({
        ...prev,
        [probId]: { ok: true, msg: `Correct! ${explanation}` },
      }));
      if (!progress.solvedProblemIds.includes(probId)) {
        await onProgressChange({
          ...progress,
          solvedProblemIds: [...progress.solvedProblemIds, probId],
          updatedAt: new Date().toISOString(),
        });
      }
    } else {
      setCheckFeedback((prev) => ({
        ...prev,
        [probId]: { ok: false, msg: 'Not quite — check the hint or review the worked example.' },
      }));
    }
  };

  const handleSubmitQuiz = async (topic: LearningTopic) => {
    setQuizError(null);
    const unanswered = topic.quiz.filter((q) => quizSelections[q.id] === undefined);
    if (unanswered.length > 0) {
      setQuizError(`Please answer all ${topic.quiz.length} questions before submitting.`);
      return;
    }

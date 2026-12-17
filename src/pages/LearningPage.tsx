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
    let score = 0;
    topic.quiz.forEach((q) => {
      if (quizSelections[q.id] === q.correctIndex) score++;
    });
    setQuizScores((prev) => ({ ...prev, [topic.id]: { score, total: topic.quiz.length } }));
    setQuizSubmitted((prev) => ({ ...prev, [topic.id]: true }));
    await onProgressChange({
      ...progress,
      quizAttempts: [
        ...progress.quizAttempts,
        {
          topicId: topic.id,
          score,
          total: topic.quiz.length,
          completedAt: new Date().toISOString(),
        },
      ],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRetakeQuiz = (topic: LearningTopic) => {
    setQuizError(null);
    setQuizSubmitted((prev) => ({ ...prev, [topic.id]: false }));
    setQuizSelections((prev) => {
      const next = { ...prev };
      topic.quiz.forEach((q) => delete next[q.id]);
      return next;
    });
  };

  const startEditNote = (note: StudyNote) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteLatex(note.latexFormula || '');
    setNoteCollectionId(note.collectionId || '');
    setNoteError(null);
  };

  const cancelEditNote = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setNoteLatex('');
    setNoteCollectionId('');
    setNoteError(null);
  };

  const handleSaveNote = async () => {
    setNoteError(null);
    if (!noteTitle.trim() || !noteContent.trim()) {
      setNoteError('Please enter both a note title and note content.');
      return;
    }
    setSavingNote(true);
    try {
      const existing = editingNoteId ? notes.find((n) => n.id === editingNoteId) : undefined;
      const now = new Date().toISOString();
      await dbService.saveNote({
        id: existing ? existing.id : `note_${crypto.randomUUID()}`,
        userId: user.id,
        title: noteTitle.trim(),
        content: noteContent.trim(),
        latexFormula: noteLatex.trim() || undefined,
        topicId: existing?.topicId ?? activeTopic.id,
        collectionId: noteCollectionId || undefined,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      });
      cancelEditNote();
      await onRefreshNotes();
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (editingNoteId === id) cancelEditNote();
    await dbService.deleteNote(id);
    await onRefreshNotes();
  };

  const filteredTopics =
    categoryFilter === 'All'
      ? LEARNING_TOPICS
      : LEARNING_TOPICS.filter((t) => t.category === categoryFilter);

  const filteredFormulas = FORMULA_LIBRARY.filter(
    (f) =>
      !formulaSearch.trim() ||
      f.name.toLowerCase().includes(formulaSearch.toLowerCase()) ||
      f.category.toLowerCase().includes(formulaSearch.toLowerCase()) ||
      f.notes.toLowerCase().includes(formulaSearch.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
            Learning Environment
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {progress.completedTopicIds.length} of {LEARNING_TOPICS.length} topics completed ·{' '}
            {progress.solvedProblemIds.length} practice problems solved · {notes.length} saved notes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-violet-100/70 p-1">
          {(
            [
              { id: 'topics', label: 'Topics & Examples', icon: BookOpen },
              { id: 'practice', label: 'Practice Problems', icon: HelpCircle },
              { id: 'quizzes', label: 'Quizzes', icon: ClipboardCheck },
              { id: 'formulas', label: 'Formula Library', icon: Library },
              { id: 'notes', label: 'Saved Notes', icon: FilePlus2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-violet-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>

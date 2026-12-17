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
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split for Topics / Practice / Quizzes */}
      {(activeTab === 'topics' || activeTab === 'practice' || activeTab === 'quizzes') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Curriculum Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-violet-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Filter by Subject</span>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-md border border-violet-200 bg-white px-2.5 py-1 text-xs text-slate-800"
                >
                  <option value="All">All Subjects</option>
                  <option value="Algebra">Algebra</option>
                  <option value="Trigonometry">Trigonometry</option>
                  <option value="Linear Algebra">Linear Algebra</option>
                  <option value="Calculus">Calculus</option>
                  <option value="Statistics">Statistics</option>
                </select>
              </div>

              <div className="mt-4 divide-y divide-violet-100">
                {filteredTopics.map((topic) => {
                  const done = progress.completedTopicIds.includes(topic.id);
                  const active = topic.id === activeTopic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        setSelectedTopicId(topic.id);
                        setQuizError(null);
                      }}
                      className={`flex w-full items-start justify-between gap-3 py-3 px-2.5 text-left rounded-lg transition-colors cursor-pointer ${
                        active ? 'bg-violet-50 text-violet-950' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-violet-700">
                          {topic.category} · {topic.readTime}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-slate-900">
                          {topic.title}
                        </div>
                      </div>
                      {done && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-1" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Topic Content */}
          <div className="lg:col-span-8 rounded-xl border border-violet-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-violet-100 pb-4">
              <div>
                <div className="text-xs font-medium text-violet-700">
                  {activeTopic.category} · {activeTopic.readTime}
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
                  {activeTopic.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void toggleTopicComplete(activeTopic.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isTopicCompleted
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-violet-200 bg-white text-slate-700 hover:bg-violet-50'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isTopicCompleted ? 'Completed' : 'Mark Complete'}</span>
              </button>
            </div>

            {activeTab === 'topics' && (
              <div className="mt-6 space-y-6">
                <div className="space-y-3 text-sm leading-relaxed text-slate-700">
                  {activeTopic.explanation.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>

                <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-4">
                  <div className="text-xs font-semibold text-violet-800">Core Theorem / Identity</div>
                  <div className="mt-2 overflow-x-auto text-base text-slate-950">
                    <MathLatex math={activeTopic.keyFormulaLatex} displayMode />
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-base font-semibold text-slate-950">
                      Worked Example
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenInLab(
                          activeTopic.workedExample.tryInModule,
                          activeTopic.workedExample.presetExpr
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <span>Try in Workspace</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-2 text-sm font-medium text-slate-900">
                    {activeTopic.workedExample.problem}
                  </p>
                  <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
                    {activeTopic.workedExample.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                  <div className="mt-4 rounded-md bg-slate-50 px-4 py-2.5 text-sm text-indigo-950">
                    <MathLatex math={activeTopic.workedExample.answerLatex} />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'practice' && (
              <div className="mt-6 space-y-5">
                {activeTopic.practiceProblems.map((prob, idx) => {
                  const fb = checkFeedback[prob.id];
                  const solved = progress.solvedProblemIds.includes(prob.id);
                  return (
                    <div key={prob.id} className="rounded-lg border border-violet-200 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-violet-700">
                          Problem {idx + 1}
                        </span>
                        {solved && (
                          <span className="text-xs font-medium text-emerald-700">
                            ✓ Solved
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-900">{prob.question}</p>

                      <div className="flex flex-wrap items-center gap-3">
                        <input
                          type="text"
                          value={answers[prob.id] ?? ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [prob.id]: e.target.value }))
                          }
                          placeholder="Enter your answer..."
                          className="w-56 rounded-lg border border-violet-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void handleCheckProblem(
                              prob.id,
                              prob.acceptedAnswers,
                              prob.solutionExplanation
                            )
                          }
                          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                        >
                          Check Answer
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHintsShown((prev) => ({ ...prev, [prob.id]: !prev[prob.id] }))
                          }
                          className="rounded-lg border border-violet-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
                        >
                          {hintsShown[prob.id] ? 'Hide Hint' : 'Show Hint'}
                        </button>
                      </div>

                      {hintsShown[prob.id] && (
                        <p className="text-xs text-slate-600 bg-violet-50/70 rounded-md px-3 py-2">
                          Hint: {prob.hint}
                        </p>
                      )}

                      {fb && (
                        <div
                          className={`rounded-md px-3.5 py-2.5 text-xs font-medium ${
                            fb.ok
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {fb.msg}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'quizzes' && (
              <div className="mt-6 space-y-6">
                {quizSubmitted[activeTopic.id] && quizScores[activeTopic.id] && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-950">
                    Quiz Score: {quizScores[activeTopic.id].score} / {quizScores[activeTopic.id].total} (
                    {Math.round(
                      (quizScores[activeTopic.id].score / quizScores[activeTopic.id].total) * 100
                    )}
                    %)
                  </div>
                )}

                {quizError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
                    {quizError}
                  </div>
                )}

                {activeTopic.quiz.map((q, idx) => {
                  const chosen = quizSelections[q.id];
                  const submitted = quizSubmitted[activeTopic.id];
                  return (
                    <div key={q.id} className="rounded-lg border border-violet-200 p-5">
                      <div className="text-xs font-semibold text-violet-700">
                        Question {idx + 1} of {activeTopic.quiz.length}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900">{q.prompt}</p>
                      <div className="mt-3 space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isRight = optIdx === q.correctIndex;
                          let style = 'border-slate-200 bg-white text-slate-800 hover:bg-violet-50/40';
                          if (submitted) {
                            if (isRight) style = 'border-emerald-300 bg-emerald-50 text-emerald-950 font-semibold';
                            else if (isSelected) style = 'border-rose-300 bg-rose-50 text-rose-900';
                          } else if (isSelected) {
                            style = 'border-violet-500 bg-violet-50 text-violet-950 font-medium';
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={submitted}
                              onClick={() => {
                                setQuizSelections((prev) => ({ ...prev, [q.id]: optIdx }));
                                if (quizError) setQuizError(null);
                              }}
                              className={`w-full rounded-lg border px-4 py-2.5 text-left text-xs transition-colors cursor-pointer ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {submitted && (
                        <p className="mt-3 text-xs text-slate-600 bg-slate-50 rounded-md px-3 py-2">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="flex items-center justify-between pt-2">
                  {!quizSubmitted[activeTopic.id] ? (
                    <button
                      type="button"
                      onClick={() => void handleSubmitQuiz(activeTopic)}
                      className="rounded-lg bg-violet-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
                    >
                      Submit Quiz &amp; Save Score
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRetakeQuiz(activeTopic)}
                      className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-violet-100 cursor-pointer"
                    >
                      Retake Quiz
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Formula Library */}
      {activeTab === 'formulas' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={formulaSearch}
              onChange={(e) => setFormulaSearch(e.target.value)}
              placeholder="Filter formulas by name or branch..."
              className="w-full rounded-lg border border-violet-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
            />
          </div>

          {filteredFormulas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-violet-200 bg-white p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">
                No formulas match &ldquo;{formulaSearch}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setFormulaSearch('')}
                className="rounded-lg border border-violet-200 px-4 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50 cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredFormulas.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-col justify-between rounded-xl border border-violet-200 bg-white p-5"
                >
                  <div>
                    <div className="text-xs font-medium text-violet-700">{f.category}</div>
                    <h3 className="mt-1 font-display text-base font-semibold text-slate-950">
                      {f.name}
                    </h3>
                    <div className="mt-3 overflow-x-auto rounded-lg bg-violet-50/50 p-3 text-sm text-slate-950">
                      <MathLatex math={f.latex} displayMode />
                    </div>
                    <p className="mt-3 text-xs text-slate-600">{f.notes}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-violet-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(f.latex);
                        setCopiedId(f.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-violet-700 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedId === f.id ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenInLab(f.targetModule, f.expressionForLab)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      <span>Open in Lab</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Saved Study Notes */}
      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-violet-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950">
                {editingNoteId ? 'Edit Study Note' : 'Create Study Note'}
              </h2>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={cancelEditNote}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {noteError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {noteError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Title</label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => {
                  setNoteTitle(e.target.value);
                  if (noteError) setNoteError(null);
                }}
                placeholder="e.g., Integration by Parts Identity"
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Optional KaTeX Formula
              </label>
              <input
                type="text"
                value={noteLatex}
                onChange={(e) => setNoteLatex(e.target.value)}
                placeholder="\int u\,dv = uv - \int v\,du"
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
              />
              {noteLatex.trim() && (
                <div className="mt-2 rounded-md bg-violet-50/50 p-2 text-xs">
                  <MathLatex math={noteLatex} />
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Collection (optional)
              </label>
              <select
                value={noteCollectionId}
                onChange={(e) => setNoteCollectionId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="">Unassigned</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Notes</label>
              <textarea
                rows={4}
                value={noteContent}
                onChange={(e) => {
                  setNoteContent(e.target.value);
                  if (noteError) setNoteError(null);
                }}
                placeholder="Write derivations, intuition, or reminders..."
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={savingNote}
              onClick={() => void handleSaveNote()}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {savingNote
                ? 'Saving Note...'
                : editingNoteId
                ? 'Update Note in IndexedDB'
                : 'Save Note to IndexedDB'}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {notes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-violet-200 bg-white p-10 text-center text-sm text-slate-500">
                No saved notes yet. Create your first mathematical note on the left.
              </div>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="rounded-xl border border-violet-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-950">
                        {n.title}
                      </h3>
                      <div className="text-[11px] text-slate-500">
                        Updated {new Date(n.updatedAt).toLocaleString()}
                        {n.collectionId && collectionMap.has(n.collectionId)
                          ? ` · ${collectionMap.get(n.collectionId)}`
                          : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Edit note"
                        onClick={() => startEditNote(n)}
                        className="rounded p-1.5 text-slate-400 hover:bg-violet-50 hover:text-violet-700 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={() => void handleDeleteNote(n.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {n.latexFormula && (
                    <div className="mt-3 overflow-x-auto rounded-lg bg-violet-50/50 p-3 text-sm">
                      <MathLatex math={n.latexFormula} displayMode />
                    </div>
                  )}
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {n.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

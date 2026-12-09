import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit2,
  Eye,
  HelpCircle,
  Lock,
  MoreVertical,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { CategoryIcon } from '../../components/CategoryIcon';
import { QuestionImage } from '../../components/QuestionImage';
import { DifficultyBadge, ModeBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Category,
  PaginatedResponse,
  Quiz,
  QuizMode,
  QuizPreviewResponse,
} from '../../types';
import {
  formatDeadline,
  formatTimeRemainingShort,
  fromDateTimeLocalInput,
  getPresetDateTimeLocal,
  isClosingSoon,
  isDeadlinePassed,
  toDateTimeLocalInput,
} from '../../utils/deadline';

const DEADLINE_PRESETS: Array<{ label: string; days: number }> = [
  { label: 'Tomorrow 11:59 PM', days: 1 },
  { label: '+3 Days', days: 3 },
  { label: '+7 Days', days: 7 },
  { label: '+14 Days', days: 14 },
];

export const QuizBuilderPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [previewData, setPreviewData] = useState<QuizPreviewResponse | null>(
    null,
  );
  const [previewLoading, setPreviewLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Quiz | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [mode, setMode] = useState<QuizMode>('PRACTICE');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [totalQuestions, setTotalQuestions] = useState(6);
  const [passingScore, setPassingScore] = useState(60);
  const [deadlineLocal, setDeadlineLocal] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const [openMenuQuizId, setOpenMenuQuizId] = useState<string | null>(null);
  const [deadlineQuiz, setDeadlineQuiz] = useState<Quiz | null>(null);
  const [deadlineModalValue, setDeadlineModalValue] = useState('');
  const [savingDeadline, setSavingDeadline] = useState(false);

  useEffect(() => {
    if (!openMenuQuizId) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-quiz-menu-root="true"]')) return;
      setOpenMenuQuizId(null);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuQuizId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openMenuQuizId]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, cRes] = await Promise.all([
        api.get<PaginatedResponse<Quiz>>('/quizzes/manage', {
          params: { limit: 50 },
        }),
        api.get<Category[]>('/categories'),
      ]);
      setQuizzes(qRes.data.items);
      setCategories(cRes.data);
    } catch (err) {
      showToast('error', 'Failed to load quizzes', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    const prefs = user?.preferences;
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategoryId(
      courseFilter !== 'ALL'
        ? courseFilter
        : (categories[0]?.category_id ?? ''),
    );
    setMode(prefs?.defaultQuizMode ?? 'PRACTICE');
    setDurationMinutes(prefs?.defaultDurationMinutes ?? 15);
    setTotalQuestions(6);
    setPassingScore(prefs?.defaultPassingScore ?? 60);
    setDeadlineLocal('');
    setIsPublished(true);
    setModalOpen(true);
  };

  const openEdit = (quiz: Quiz) => {
    setOpenMenuQuizId(null);
    setEditing(quiz);
    setTitle(quiz.title);
    setDescription(quiz.description);
    setCategoryId(quiz.category_id);
    setMode(quiz.mode);
    setDurationMinutes(quiz.duration_minutes);
    setTotalQuestions(quiz.total_questions);
    setPassingScore(quiz.passing_score);
    setDeadlineLocal(toDateTimeLocalInput(quiz.deadline_at));
    setIsPublished(quiz.is_published);
    setModalOpen(true);
  };

  const openDeadlineModal = (quiz: Quiz) => {
    setOpenMenuQuizId(null);
    setDeadlineQuiz(quiz);
    setDeadlineModalValue(
      quiz.deadline_at
        ? toDateTimeLocalInput(quiz.deadline_at)
        : getPresetDateTimeLocal({ days: 1 }),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const convertedDeadline = deadlineLocal
      ? fromDateTimeLocalInput(deadlineLocal)
      : null;

    const existingDeadlineMs = editing?.deadline_at
      ? new Date(editing.deadline_at).getTime()
      : null;
    if (convertedDeadline) {
      const nextMs = new Date(convertedDeadline).getTime();
      if (nextMs !== existingDeadlineMs && nextMs <= Date.now()) {
        showToast(
          'error',
          'Invalid Deadline',
          'Please pick an end deadline in the future or clear the deadline.',
        );
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        category_id: categoryId,
        title,
        description,
        mode,
        duration_minutes: Number(durationMinutes),
        total_questions: Number(totalQuestions),
        passing_score: Number(passingScore),
        is_published: isPublished,
        deadline_at: convertedDeadline,
      };
      if (editing) {
        await api.patch(`/quizzes/${editing.quiz_id}`, payload);
        showToast('success', 'Quiz Updated', `"${title}" saved.`);
      } else {
        await api.post('/quizzes', payload);
        showToast('success', 'Quiz Created', `"${title}" is ready.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast('error', 'Save Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDeadlineModal = async (
    nextDeadlineIso: string | null,
    targetQuiz: Quiz,
  ) => {
    if (nextDeadlineIso) {
      const nextMs = new Date(nextDeadlineIso).getTime();
      if (Number.isNaN(nextMs) || nextMs <= Date.now()) {
        showToast(
          'error',
          'Invalid Deadline',
          'End deadline must be set to a future date and time.',
        );
        return;
      }
    }

    setSavingDeadline(true);
    try {
      await api.patch(`/quizzes/${targetQuiz.quiz_id}/deadline`, {
        deadline_at: nextDeadlineIso,
      });
      showToast(
        'success',
        nextDeadlineIso ? 'End Deadline Updated' : 'Deadline Removed',
        nextDeadlineIso
          ? `"${targetQuiz.title}" closes on ${formatDeadline(nextDeadlineIso)}.`
          : `"${targetQuiz.title}" is now open with no end deadline.`,
      );
      setDeadlineQuiz(null);
      await loadData();
    } catch (err) {
      showToast('error', 'Deadline Update Failed', extractErrorMessage(err));
    } finally {
      setSavingDeadline(false);
    }
  };

  const togglePublish = async (quiz: Quiz) => {
    setTogglingId(quiz.quiz_id);
    try {
      await api.patch(`/quizzes/${quiz.quiz_id}/publish`, {
        is_published: !quiz.is_published,
      });
      showToast(
        'success',
        quiz.is_published ? 'Moved to Draft' : 'Quiz Published',
        `"${quiz.title}" visibility updated.`,
      );
      await loadData();
    } catch (err) {
      showToast('error', 'Publish Toggle Failed', extractErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const openPreview = async (quiz: Quiz) => {
    setPreviewLoading(true);
    setPreviewData({
      quiz,
      available_questions: quiz.available_questions ?? 0,
      questions: [],
    });
    try {
      const { data } = await api.get<QuizPreviewResponse>(
        `/quizzes/${quiz.quiz_id}/preview`,
      );
      setPreviewData(data);
    } catch (err) {
      showToast('error', 'Preview Failed', extractErrorMessage(err));
      setPreviewData(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDelete = async (quiz: Quiz) => {
    try {
      await api.delete(`/quizzes/${quiz.quiz_id}`);
      showToast('success', 'Quiz Deleted', `"${quiz.title}" removed.`);
      await loadData();
    } catch (err) {
      showToast('error', 'Delete Failed', extractErrorMessage(err));
    }
  };

  const selectedCategory = categories.find((c) => c.category_id === categoryId);
  const hasNoCourses = user?.role === 'INSTRUCTOR' && categories.length === 0;
  const visibleQuizzes =
    courseFilter === 'ALL'
      ? quizzes
      : quizzes.filter((q) => q.category_id === courseFilter);

  return (
    <div className="space-y-6">
      {hasNoCourses && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-4 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold">No courses allotted yet</p>
            <p className="text-xs text-amber-800 mt-0.5">
              No courses allotted yet. Contact an Administrator to assign your
              courses (up to 2).
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quiz Builder</h1>
          <p className="text-sm text-slate-500">
            Configure Practice drills and Proctored Exams for your allotted courses.
          </p>
        </div>
        <button
          onClick={openCreate}
          disabled={hasNoCourses}
          className="q-accent-btn inline-flex items-center gap-1.5 px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Create Quiz</span>
        </button>
      </div>

      {/* Course Switcher Pills */}
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCourseFilter('ALL')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
              courseFilter === 'ALL'
                ? 'q-accent-pill text-white shadow-xs'
                : 'bg-white text-neutral-700 border border-black/[0.06] hover:bg-[#F3F4F3]'
            }`}
          >
            All My Courses ({quizzes.length})
          </button>
          {categories.map((cat) => {
            const count = quizzes.filter(
              (q) => q.category_id === cat.category_id,
            ).length;
            const active = courseFilter === cat.category_id;
            return (
              <button
                key={cat.category_id}
                type="button"
                onClick={() => setCourseFilter(cat.category_id)}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  active
                    ? 'q-accent-pill text-white shadow-xs'
                    : 'bg-white text-neutral-700 border border-black/[0.06] hover:bg-[#F3F4F3]'
                }`}
              >
                <CategoryIcon icon={cat.icon} className="h-3.5 w-3.5" />
                <span>{cat.name}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : visibleQuizzes.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No quizzes found for this filter
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {hasNoCourses
              ? 'Once an administrator assigns courses to you, you can build quizzes here.'
              : 'Click "Create Quiz" to build your first assessment.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleQuizzes.map((quiz) => {
            const expired = isDeadlinePassed(quiz.deadline_at);
            const soon = isClosingSoon(quiz.deadline_at);
            const menuOpen = openMenuQuizId === quiz.quiz_id;

            return (
              <div
                key={quiz.quiz_id}
                className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between relative"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                        <CategoryIcon
                          icon={quiz.category?.icon}
                          className="h-3.5 w-3.5"
                        />
                        {quiz.category?.name ?? 'Category'}
                      </span>
                      <ModeBadge mode={quiz.mode} />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Publish / Draft Toggle Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={quiz.is_published}
                        disabled={togglingId === quiz.quiz_id}
                        onClick={() => void togglePublish(quiz)}
                        className="inline-flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50"
                        title={
                          quiz.is_published
                            ? 'Click to switch to Draft'
                            : 'Click to Publish'
                        }
                      >
                        <span
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                            quiz.is_published ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform shadow-xs ${
                              quiz.is_published ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            quiz.is_published
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {quiz.is_published ? 'Published' : 'Draft'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void openPreview(quiz)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-semibold transition-colors"
                        title="Preview quiz"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>

                      {/* Three-Dot Actions Menu */}
                      <div className="relative" data-quiz-menu-root="true">
                        <button
                          type="button"
                          aria-label={`More actions for ${quiz.title}`}
                          aria-expanded={menuOpen}
                          onClick={() =>
                            setOpenMenuQuizId((prev) =>
                              prev === quiz.quiz_id ? null : quiz.quiz_id,
                            )
                          }
                          className="p-1.5 rounded-lg text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 border border-transparent hover:border-neutral-200 transition-colors"
                          title="Quiz options & deadline"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {menuOpen && (
                          <div className="absolute right-0 mt-1.5 w-56 rounded-2xl bg-white border border-neutral-200 shadow-xl py-1.5 z-30">
                            <div className="px-3 py-1.5 border-b border-neutral-100">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                Assessment Controls
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openDeadlineModal(quiz)}
                              className="w-full px-3 py-2 text-left text-xs font-semibold text-neutral-900 hover:bg-neutral-100 flex items-center justify-between gap-2"
                            >
                              <span className="inline-flex items-center gap-2">
                                <CalendarClock
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: 'var(--q-accent)' }}
                                />
                                <span>
                                  {quiz.deadline_at
                                    ? 'Edit End Deadline'
                                    : 'Set End Deadline'}
                                </span>
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
                                {quiz.deadline_at ? 'Set' : 'New'}
                              </span>
                            </button>

                            {quiz.deadline_at && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuQuizId(null);
                                  void handleSaveDeadlineModal(null, quiz);
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-medium text-neutral-700 hover:bg-neutral-100 flex items-center gap-2"
                              >
                                <X className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                                <span>Clear End Deadline</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEdit(quiz)}
                              className="w-full px-3 py-2 text-left text-xs font-medium text-neutral-700 hover:bg-neutral-100 flex items-center gap-2"
                            >
                              <Edit2 className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                              <span>Edit Quiz Details</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuQuizId(null);
                                void togglePublish(quiz);
                              }}
                              className="w-full px-3 py-2 text-left text-xs font-medium text-neutral-700 hover:bg-neutral-100 flex items-center gap-2"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                              <span>
                                {quiz.is_published
                                  ? 'Move to Draft'
                                  : 'Publish to Students'}
                              </span>
                            </button>

                            <div className="my-1 border-t border-neutral-100" />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuQuizId(null);
                                void handleDelete(quiz);
                              }}
                              className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                            >
                              <Trash2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Delete Quiz</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mt-3">
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {quiz.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {quiz.duration_minutes}m
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5 text-slate-400" />
                        {quiz.total_questions} / {quiz.available_questions ?? '?'} pool
                      </span>
                    </div>
                    <span className="font-semibold text-slate-800">
                      Pass ≥ {quiz.passing_score}%
                    </span>
                  </div>

                  {/* End Deadline Status Bar */}
                  <div className="flex items-center justify-between gap-2">
                    {quiz.deadline_at ? (
                      <button
                        type="button"
                        onClick={() => openDeadlineModal(quiz)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                          expired
                            ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            : soon
                              ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        }`}
                        title="Click to update end deadline"
                      >
                        {expired ? (
                          <Lock className="h-3 w-3 shrink-0" />
                        ) : (
                          <CalendarClock className="h-3 w-3 shrink-0" />
                        )}
                        <span>
                          {expired
                            ? `Deadline Passed • ${formatDeadline(quiz.deadline_at)}`
                            : `Ends ${formatDeadline(quiz.deadline_at)} (${formatTimeRemainingShort(quiz.deadline_at)})`}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openDeadlineModal(quiz)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70 transition-colors"
                        title="Click to set an end deadline"
                      >
                        <CalendarClock className="h-3 w-3 shrink-0" />
                        <span>No End Deadline • Always Open</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100/80">
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-neutral-50 border border-neutral-200/80 text-[11px] font-semibold text-neutral-700">
                      <Users className="h-3.5 w-3.5 text-neutral-900" />
                      <span>
                        {quiz.attemptCount ?? 0}{' '}
                        {(quiz.attemptCount ?? 0) === 1 ? 'Attempt' : 'Attempts'}{' '}
                        • {quiz.uniqueStudentCount ?? 0}{' '}
                        {(quiz.uniqueStudentCount ?? 0) === 1
                          ? 'Student'
                          : 'Students'}
                      </span>
                    </div>

                    {user?.role === 'INSTRUCTOR' && (
                      <Link
                        to={`/instructor/quizzes/${quiz.quiz_id}/submissions`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3F4F3] hover:bg-[#EAECEB] text-neutral-900 text-xs font-semibold transition-colors"
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        <span>View Submissions</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Quiz Modal */}
      {previewData && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl border border-neutral-200 max-h-[88vh] flex flex-col">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-neutral-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <ModeBadge mode={previewData.quiz.mode} />
                  <span className="text-xs font-semibold text-neutral-800 bg-neutral-100 px-2.5 py-0.5 rounded-full">
                    {previewData.quiz.category?.name ?? 'Course'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Preview: {previewData.quiz.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {previewData.quiz.duration_minutes} mins • Draws{' '}
                  {previewData.quiz.total_questions} question(s) from{' '}
                  {previewData.available_questions} available • Pass ≥{' '}
                  {previewData.quiz.passing_score}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-4 pr-1 flex-1">
              {previewLoading ? (
                [1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl bg-slate-100 animate-pulse"
                  />
                ))
              ) : previewData.questions.length === 0 ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 text-center text-sm text-amber-900">
                  No questions exist in this course pool yet. Add questions in the Question Bank before publishing.
                </div>
              ) : (
                previewData.questions.map((q, idx) => {
                  return (
                    <div
                      key={q.question_id}
                      className="rounded-2xl border border-slate-200 p-4 bg-slate-50/40"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                          Question {idx + 1}
                        </span>
                        <DifficultyBadge difficulty={q.declared_difficulty} />
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        {q.question_text}
                      </p>
                      {q.image_url && (
                        <div className="mt-3">
                          <QuestionImage
                            src={q.image_url}
                            alt="Question visual"
                            className="max-h-40 rounded-lg border border-slate-200 bg-white p-2 object-contain"
                          />
                        </div>
                      )}
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => (
                          <div
                            key={opt.option_id}
                            className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                              opt.is_correct
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            <span>{opt.option_text}</span>
                            {opt.is_correct && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            )}
                          </div>
                        ))}
                      </div>
                      {q.explanation && (
                        <p className="text-[11px] text-slate-600 mt-2 bg-white rounded-lg px-3 py-2 border border-slate-200">
                          <strong>Explanation:</strong> {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="q-accent-btn px-5 py-2 text-white text-xs font-semibold"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Quiz Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Quiz Configuration' : 'Build New Quiz'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quiz Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Operating Systems Midterm Exam"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Pool
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.category_id} value={c.category_id}>
                      {c.name} ({c.question_count ?? 0} questions available)
                    </option>
                  ))}
                </select>
                {selectedCategory && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Available pool: {selectedCategory.question_count ?? 0} question(s)
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Assessment Mode
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMode('PRACTICE')}
                    className={`p-3.5 rounded-2xl text-left transition-all ${
                      mode === 'PRACTICE'
                        ? 'q-accent-choice-active'
                        : 'bg-[#F3F4F3] border-2 border-transparent hover:bg-[#EAECEB]'
                    }`}
                  >
                    <p className="text-xs font-bold">PRACTICE</p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      Timed self-assessment without focus violation tracking.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('PROCTORED_EXAM')}
                    className={`p-3.5 rounded-2xl text-left transition-all ${
                      mode === 'PROCTORED_EXAM'
                        ? 'q-accent-pill text-white'
                        : 'bg-[#F3F4F3] border-2 border-transparent hover:bg-[#EAECEB]'
                    }`}
                  >
                    <p className="text-xs font-bold flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      PROCTORED_EXAM
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        mode === 'PROCTORED_EXAM'
                          ? 'text-white/80'
                          : 'text-neutral-500'
                      }`}
                    >
                      Logs tab-switches/blurs &amp; flags at threshold violations.
                    </p>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Questions Drawn
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={totalQuestions}
                    onChange={(e) => setTotalQuestions(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Passing (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={passingScore}
                    onChange={(e) => setPassingScore(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Submission End Deadline (Optional)
                  </label>
                  {deadlineLocal && (
                    <button
                      type="button"
                      onClick={() => setDeadlineLocal('')}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Clear deadline
                    </button>
                  )}
                </div>
                <input
                  type="datetime-local"
                  value={deadlineLocal}
                  onChange={(e) => setDeadlineLocal(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {DEADLINE_PRESETS.slice(0, 3).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setDeadlineLocal(
                          getPresetDateTimeLocal({ days: preset.days }),
                        )
                      }
                      className="px-2.5 py-1 rounded-full bg-[#F3F4F3] hover:bg-[#EAECEB] text-[11px] font-semibold text-neutral-700 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Students can take this quiz until this time. After that, access closes automatically.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions and topics covered..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                <span>Publish immediately to students</span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="q-accent-btn px-5 py-2 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : editing ? 'Update Quiz' : 'Create Quiz'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Three-Dot Quick End Deadline Modal Form */}
      {deadlineQuiz && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <ModeBadge mode={deadlineQuiz.mode} />
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      deadlineQuiz.is_published
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {deadlineQuiz.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Set End Deadline
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                  {deadlineQuiz.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeadlineQuiz(null)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close deadline form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 mb-4 text-xs text-slate-700">
              <span className="font-semibold">Current Access: </span>
              {deadlineQuiz.deadline_at ? (
                isDeadlinePassed(deadlineQuiz.deadline_at) ? (
                  <span className="text-rose-600 font-semibold">
                    Closed on {formatDeadline(deadlineQuiz.deadline_at)}
                  </span>
                ) : (
                  <span className="text-emerald-700 font-semibold">
                    Open until {formatDeadline(deadlineQuiz.deadline_at)}
                  </span>
                )
              ) : (
                <span>No deadline (students can take anytime)</span>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const iso = deadlineModalValue
                  ? fromDateTimeLocalInput(deadlineModalValue)
                  : null;
                void handleSaveDeadlineModal(iso, deadlineQuiz);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  End Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={deadlineModalValue}
                  onChange={(e) => setDeadlineModalValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />

                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                  {DEADLINE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setDeadlineModalValue(
                          getPresetDateTimeLocal({ days: preset.days }),
                        )
                      }
                      className="px-2.5 py-1 rounded-full bg-[#F3F4F3] hover:bg-[#EAECEB] text-[11px] font-semibold text-neutral-700 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {deadlineQuiz.deadline_at ? (
                  <button
                    type="button"
                    disabled={savingDeadline}
                    onClick={() =>
                      void handleSaveDeadlineModal(null, deadlineQuiz)
                    }
                    className="px-3.5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    Remove Deadline
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDeadlineQuiz(null)}
                    className="px-4 py-2 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingDeadline}
                    className="q-accent-btn px-5 py-2 disabled:opacity-60 text-white text-xs font-semibold"
                  >
                    {savingDeadline ? 'Saving...' : 'Save End Deadline'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

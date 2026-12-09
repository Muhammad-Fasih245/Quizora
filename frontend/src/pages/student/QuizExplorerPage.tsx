import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarClock,
  Clock,
  HelpCircle,
  Lock,
  Play,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { CategoryIcon } from '../../components/CategoryIcon';
import { ProctoringReadinessModal } from '../../components/ProctoringReadinessModal';
import { QuizGuidelinesModal } from '../../components/QuizGuidelines';
import { ModeBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { requestExamFullscreen } from '../../hooks/useProctoring';
import { Category, PaginatedResponse, Quiz, QuizMode } from '../../types';
import {
  formatDeadline,
  formatTimeRemainingShort,
  isClosingSoon,
  isDeadlinePassed,
} from '../../utils/deadline';
import { formatInstructorName } from '../../utils/instructor';

export const QuizExplorerPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const preferredExplorerMode = user?.preferences?.defaultExplorerMode;
  const initialPreferredMode: '' | QuizMode =
    preferredExplorerMode === 'PRACTICE' ||
    preferredExplorerMode === 'PROCTORED_EXAM'
      ? preferredExplorerMode
      : '';

  const [categories, setCategories] = useState<Category[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [mode, setMode] = useState<'' | QuizMode>(initialPreferredMode);
  const modeTouchedRef = useRef(false);
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (modeTouchedRef.current) return;
    setMode(initialPreferredMode);
  }, [initialPreferredMode]);

  const [proctoredConfirmQuiz, setProctoredConfirmQuiz] = useState<Quiz | null>(
    null,
  );
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);

  useEffect(() => {
    api
      .get<Category[]>('/categories')
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  const fetchQuizzes = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {
        page,
        limit: 6,
        sortBy,
      };
      if (search.trim()) params.search = search.trim();
      if (categoryId) params.categoryId = categoryId;
      if (mode) params.mode = mode;

      const { data } = await api.get<PaginatedResponse<Quiz>>('/quizzes', {
        params,
      });
      setQuizzes(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      showToast('error', 'Failed to load quizzes', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, search, categoryId, mode, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchQuizzes();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchQuizzes]);

  const handleStartClick = (quiz: Quiz) => {
    if (isDeadlinePassed(quiz.deadline_at)) {
      showToast(
        'error',
        'Quiz Closed',
        `The submission deadline (${formatDeadline(quiz.deadline_at)}) has already passed.`,
      );
      return;
    }
    if (quiz.mode === 'PROCTORED_EXAM') {
      setProctoredConfirmQuiz(quiz);
    } else {
      navigate(`/student/quiz/${quiz.quiz_id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quiz Explorer</h1>
          <p className="text-sm text-slate-500">
            Browse {total} published assessments across Computer Science domains.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setGuidelinesOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-neutral-50 border border-black/[0.08] text-xs font-semibold text-neutral-800 shadow-2xs transition-colors self-start sm:self-auto shrink-0"
        >
          <BookOpen
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: 'var(--q-accent)' }}
          />
          <span>Quiz Guidelines</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="q-card p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search quizzes by title, topic, or description..."
              className="q-input w-full pl-10 pr-4 py-2.5 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="q-input w-full px-3.5 py-2.5 text-sm"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.category_id} value={cat.category_id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={mode}
              onChange={(e) => {
                modeTouchedRef.current = true;
                setMode(e.target.value as '' | QuizMode);
                setPage(1);
              }}
              className="q-input w-full px-3.5 py-2.5 text-sm"
            >
              <option value="">All Modes</option>
              <option value="PRACTICE">Practice</option>
              <option value="PROCTORED_EXAM">Proctored Exam</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-neutral-400 shrink-0 hidden sm:block" />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="q-input w-full px-3.5 py-2.5 text-sm"
            >
              <option value="newest">Newest</option>
              <option value="title">Title (A-Z)</option>
              <option value="duration">Duration</option>
              <option value="passing_score">Passing Score</option>
            </select>
          </div>
        </div>
      </div>

      {/* Quiz Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center">
          <p className="text-base font-semibold text-slate-800">
            No quizzes match your current filters
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Try clearing search keywords or switching category filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {quizzes.map((quiz) => {
            const expired = isDeadlinePassed(quiz.deadline_at);
            const closingSoon = isClosingSoon(quiz.deadline_at);

            return (
              <div
                key={quiz.quiz_id}
                className={`q-card hover:shadow-lg transition-shadow p-5 flex flex-col justify-between ${
                  expired ? 'opacity-85' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-800 bg-[#F3F4F3] px-3 py-1 rounded-full">
                      <CategoryIcon
                        icon={quiz.category?.icon}
                        className="h-3.5 w-3.5"
                      />
                      <span>{quiz.category?.name ?? 'General'}</span>
                    </div>
                    <ModeBadge mode={quiz.mode} />
                  </div>

                  <h3 className="text-base font-bold text-neutral-950 line-clamp-2">
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-neutral-600 mt-1.5 line-clamp-2 leading-relaxed">
                    {quiz.description || 'Timed multiple-choice assessment drawn randomly from the topic pool.'}
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center q-surface-soft p-2.5">
                    <div>
                      <div className="flex items-center justify-center gap-1 text-slate-500 text-[11px]">
                        <Clock className="h-3 w-3" /> Time
                      </div>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">
                        {quiz.duration_minutes}m
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center justify-center gap-1 text-slate-500 text-[11px]">
                        <HelpCircle className="h-3 w-3" /> Items
                      </div>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">
                        {quiz.total_questions} Qs
                      </p>
                    </div>
                    <div>
                      <div className="text-slate-500 text-[11px]">Pass</div>
                      <p className="text-xs font-bold text-slate-800 mt-0.5">
                        {quiz.passing_score}%
                      </p>
                    </div>
                  </div>

                  {quiz.deadline_at && (
                    <div
                      className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                        expired || closingSoon
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {expired ? (
                        <Lock className="h-3 w-3 shrink-0 text-rose-600" />
                      ) : (
                        <CalendarClock className="h-3 w-3 shrink-0 text-rose-600" />
                      )}
                      <span>
                        {expired
                          ? `Deadline Passed • ${formatDeadline(quiz.deadline_at)}`
                          : `Ends ${formatDeadline(quiz.deadline_at)} (${formatTimeRemainingShort(quiz.deadline_at)})`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-medium text-slate-600 truncate min-w-0"
                    title={`By ${formatInstructorName(quiz.instructor?.full_name)}`}
                  >
                    By {formatInstructorName(quiz.instructor?.full_name)}
                  </span>
                  {expired ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-200 text-slate-500 text-xs font-semibold cursor-not-allowed"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Closed</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStartClick(quiz)}
                      className="q-accent-btn inline-flex items-center gap-1.5 px-4 py-2 text-white text-xs font-semibold shadow-sm"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Start Quiz</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-slate-500">
            Page {page} of {totalPages} ({total} quizzes)
          </p>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Proctoring Readiness Modal */}
      <ProctoringReadinessModal
        open={Boolean(proctoredConfirmQuiz)}
        title={proctoredConfirmQuiz?.title ?? ''}
        durationMinutes={proctoredConfirmQuiz?.duration_minutes}
        totalQuestions={proctoredConfirmQuiz?.total_questions}
        passingScore={proctoredConfirmQuiz?.passing_score}
        deadlineAt={proctoredConfirmQuiz?.deadline_at}
        onCancel={() => setProctoredConfirmQuiz(null)}
        onConfirm={() => {
          if (!proctoredConfirmQuiz) return;
          const id = proctoredConfirmQuiz.quiz_id;
          setProctoredConfirmQuiz(null);
          void requestExamFullscreen();
          navigate(`/student/quiz/${id}`, {
            state: { proctoringConfirmed: true },
          });
        }}
      />

      {/* Quiz Guidelines Modal */}
      <QuizGuidelinesModal
        open={guidelinesOpen}
        onClose={() => setGuidelinesOpen(false)}
      />
    </div>
  );
};

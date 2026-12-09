import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Maximize2,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { ProctoringReadinessModal } from '../../components/ProctoringReadinessModal';
import { QuestionImage } from '../../components/QuestionImage';
import { DifficultyBadge, ModeBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { requestExamFullscreen, useProctoring } from '../../hooks/useProctoring';
import { Question, Quiz, QuizAttempt } from '../../types';
import { formatDeadline, isDeadlinePassed } from '../../utils/deadline';

interface StartAttemptResponse {
  attempt: QuizAttempt;
  quiz: Quiz;
  remaining_seconds: number;
  questions: Question[];
}

export const QuizRunnerPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const preConfirmed = Boolean(
    (location.state as { proctoringConfirmed?: boolean } | null)
      ?.proctoringConfirmed,
  );

  const studentPrefs = user?.preferences ?? {};
  const shortcutsEnabled = studentPrefs.enableQuizShortcuts !== false;
  const warnUnanswered = studentPrefs.warnOnUnansweredSubmit !== false;
  const oneMinuteAlertEnabled = studentPrefs.enableOneMinuteAlert !== false;

  const [policyThreshold, setPolicyThreshold] = useState(3);
  const [loading, setLoading] = useState(true);
  const [readinessQuiz, setReadinessQuiz] = useState<Quiz | null>(null);
  const [expiredQuiz, setExpiredQuiz] = useState<Quiz | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const timeSpentRef = useRef<Record<string, number>>({});
  const questionEnterMsRef = useRef<number>(Date.now());
  const deadlineMsRef = useRef<number>(0);
  const submittedRef = useRef<boolean>(false);
  const startedRef = useRef<boolean>(false);
  const oneMinuteWarnedRef = useRef<boolean>(false);
  const handleLockdownRef = useRef<(() => void) | null>(null);

  const isProctored = quiz?.mode === 'PROCTORED_EXAM';

  useEffect(() => {
    api
      .get<{ autoFlagThreshold: number }>('/proctoring/policy')
      .then((res) => {
        if (res.data.autoFlagThreshold) {
          setPolicyThreshold(res.data.autoFlagThreshold);
        }
      })
      .catch(() => {});
  }, []);

  const {
    violationCount,
    threshold: violationThreshold,
    isFlagged,
    isFullscreen,
    isOutOfCompliance,
    remainingCountdownSeconds,
    secondsUntilNextStrike,
    activeViolationReason,
    warningBanner,
    dismissBanner,
    enterFullscreen,
  } = useProctoring({
    attemptId: attempt?.attempt_id ?? null,
    enabled: Boolean(
      attempt && isProctored && !submittedRef.current && !submitting,
    ),
    initialViolations: attempt?.violation_count ?? 0,
    autoFlagThreshold: policyThreshold,
    onViolation: (res) => {
      if (!res.thresholdReached) {
        showToast(
          'warning',
          'Proctoring Strike Logged',
          `Strike ${res.violation_count}/${res.threshold} recorded (${res.action_type.replace(/_/g, ' ')}).`,
        );
      }
    },
    onThresholdReached: () => {
      handleLockdownRef.current?.();
    },
  });

  const recordActiveQuestionTime = useCallback(() => {
    const activeQ = questions[currentIndex];
    if (!activeQ) return;
    const now = Date.now();
    const deltaSec = Math.max(
      0,
      Math.round((now - questionEnterMsRef.current) / 1000),
    );
    timeSpentRef.current[activeQ.question_id] =
      (timeSpentRef.current[activeQ.question_id] ?? 0) + deltaSec;
    questionEnterMsRef.current = now;
  }, [questions, currentIndex]);

  const handleSubmit = useCallback(
    async (autoSubmitted = false, autoSubmittedDueToViolation = false) => {
      if (!attempt || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setConfirmSubmitOpen(false);

      recordActiveQuestionTime();

      const answersPayload = questions.map((q) => ({
        question_id: q.question_id,
        selected_option_id: selectedAnswers[q.question_id] ?? null,
        time_spent_seconds: Math.max(
          1,
          timeSpentRef.current[q.question_id] ?? 1,
        ),
      }));

      try {
        await api.post(`/attempts/${attempt.attempt_id}/submit`, {
          answers: answersPayload,
          auto_submitted: autoSubmitted,
          autoSubmittedDueToViolation,
        });
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        if (autoSubmittedDueToViolation) {
          showToast(
            'error',
            '3-Strike Integrity Lockdown',
            '3 violations reached. Your exam was automatically submitted for integrity review.',
          );
        } else {
          showToast(
            autoSubmitted ? 'warning' : 'success',
            autoSubmitted ? 'Time Expired — Auto-Submitted' : 'Quiz Submitted!',
            'Your answers have been graded transactionally.',
          );
        }
        navigate(`/student/results/${attempt.attempt_id}`, { replace: true });
      } catch (err) {
        submittedRef.current = false;
        setSubmitting(false);
        showToast('error', 'Submission Failed', extractErrorMessage(err));
      }
    },
    [
      attempt,
      questions,
      selectedAnswers,
      recordActiveQuestionTime,
      showToast,
      navigate,
    ],
  );

  handleLockdownRef.current = () => {
    void handleSubmit(true, true);
  };

  const applyStartedAttempt = useCallback((data: StartAttemptResponse) => {
    setAttempt(data.attempt);
    setQuiz(data.quiz);
    setQuestions(data.questions);
    setRemainingSeconds(data.remaining_seconds);
    deadlineMsRef.current = Date.now() + data.remaining_seconds * 1000;
    questionEnterMsRef.current = Date.now();
    if (data.quiz.mode === 'PROCTORED_EXAM' && !document.fullscreenElement) {
      void requestExamFullscreen();
    }
  }, []);

  const beginAttempt = useCallback(
    (id: string) => {
      setLoading(true);
      return api
        .post<StartAttemptResponse>(`/attempts/start/${id}`)
        .then((res) => applyStartedAttempt(res.data))
        .catch((err) => {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          showToast('error', 'Unable to start quiz', extractErrorMessage(err));
          navigate('/student/explore', { replace: true });
        })
        .finally(() => setLoading(false));
    },
    [applyStartedAttempt, navigate, showToast],
  );

  const beginAdaptiveAttempt = useCallback(() => {
    setLoading(true);
    return api
      .post<StartAttemptResponse>('/attempts/start-adaptive')
      .then((res) => applyStartedAttempt(res.data))
      .catch((err) => {
        showToast(
          'error',
          'Unable to start adaptive quiz',
          extractErrorMessage(err),
        );
        navigate('/student', { replace: true });
      })
      .finally(() => setLoading(false));
  }, [applyStartedAttempt, navigate, showToast]);

  // Check quiz mode on mount and show Proctoring Readiness Modal before starting timer if needed
  useEffect(() => {
    const isAdaptiveRoute = location.pathname.endsWith('/adaptive');
    if (startedRef.current) return;
    if (isAdaptiveRoute) {
      startedRef.current = true;
      void beginAdaptiveAttempt();
      return;
    }

    if (!quizId) return;
    startedRef.current = true;

    api
      .get<Quiz>(`/quizzes/${quizId}`)
      .then((res) => {
        if (isDeadlinePassed(res.data.deadline_at)) {
          setExpiredQuiz(res.data);
          setLoading(false);
          return;
        }
        if (res.data.mode === 'PROCTORED_EXAM' && !preConfirmed) {
          setReadinessQuiz(res.data);
          setLoading(false);
          return;
        }
        void beginAttempt(quizId);
      })
      .catch((err) => {
        showToast('error', 'Unable to load quiz', extractErrorMessage(err));
        navigate('/student/explore', { replace: true });
        setLoading(false);
      });
  }, [
    quizId,
    preConfirmed,
    location.pathname,
    beginAttempt,
    beginAdaptiveAttempt,
    navigate,
    showToast,
  ]);

  // Countdown timer synced with wall-clock deadline; auto-submits at 00:00
  useEffect(() => {
    if (!attempt || loading || submittedRef.current) return;

    const tick = () => {
      const left = Math.max(
        0,
        Math.ceil((deadlineMsRef.current - Date.now()) / 1000),
      );
      setRemainingSeconds(left);

      if (
        oneMinuteAlertEnabled &&
        left > 0 &&
        left <= 60 &&
        !oneMinuteWarnedRef.current
      ) {
        oneMinuteWarnedRef.current = true;
        showToast(
          'warning',
          '1 Minute Remaining',
          'Less than 60 seconds left before automatic submission.',
        );
      }

      if (left <= 0 && !submittedRef.current) {
        void handleSubmit(true);
      }
    };

    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [attempt, loading, handleSubmit, oneMinuteAlertEnabled, showToast]);

  const switchQuestion = (nextIndex: number) => {
    if (nextIndex === currentIndex || nextIndex < 0 || nextIndex >= questions.length) {
      return;
    }
    recordActiveQuestionTime();
    setCurrentIndex(nextIndex);
  };

  // Keyboard shortcuts: 1-4 selects options A-D, ArrowLeft/ArrowRight moves between questions
  useEffect(() => {
    if (
      !shortcutsEnabled ||
      !attempt ||
      loading ||
      submitting ||
      confirmSubmitOpen ||
      readinessQuiz
    ) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentIndex > 0) {
          recordActiveQuestionTime();
          setCurrentIndex((idx) => Math.max(0, idx - 1));
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentIndex < questions.length - 1) {
          recordActiveQuestionTime();
          setCurrentIndex((idx) => Math.min(questions.length - 1, idx + 1));
        }
        return;
      }

      if (['1', '2', '3', '4'].includes(e.key)) {
        const activeQ = questions[currentIndex];
        const optionIndex = Number(e.key) - 1;
        const opt = activeQ?.options?.[optionIndex];
        if (activeQ && opt) {
          e.preventDefault();
          setSelectedAnswers((prev) => ({
            ...prev,
            [activeQ.question_id]: opt.option_id,
          }));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcutsEnabled,
    attempt,
    loading,
    submitting,
    confirmSubmitOpen,
    readinessQuiz,
    currentIndex,
    questions,
    recordActiveQuestionTime,
  ]);

  const wrapFocusShell = (content: React.ReactNode) => (
    <div className="min-h-screen q-shell-bg quizora-shell-bg p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl w-full mx-auto">{content}</div>
    </div>
  );

  if (expiredQuiz && !attempt) {
    return wrapFocusShell(
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <div className="q-card max-w-md w-full p-7 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-950">
              Assessment Closed
            </h2>
            <p className="text-xs text-neutral-600 mt-1">
              The deadline for <strong>{expiredQuiz.title}</strong> passed on{' '}
              <strong>{formatDeadline(expiredQuiz.deadline_at)}</strong>. New attempts are no longer permitted.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/student/explore', { replace: true })}
            className="q-accent-btn px-5 py-2.5 text-white text-xs font-semibold"
          >
            Back to Explore Quizzes
          </button>
        </div>
      </div>,
    );
  }

  if (readinessQuiz && !attempt) {
    return wrapFocusShell(
      <div className="min-h-[75vh] flex items-center justify-center">
        <div className="text-center text-sm text-slate-500">
          Review the proctoring readiness instructions to begin your exam.
        </div>
        <ProctoringReadinessModal
          open={Boolean(readinessQuiz)}
          title={readinessQuiz.title}
          durationMinutes={readinessQuiz.duration_minutes}
          totalQuestions={readinessQuiz.total_questions}
          passingScore={readinessQuiz.passing_score}
          deadlineAt={readinessQuiz.deadline_at}
          onCancel={() => {
            setReadinessQuiz(null);
            navigate('/student/explore', { replace: true });
          }}
          onConfirm={() => {
            if (!quizId) return;
            setReadinessQuiz(null);
            void requestExamFullscreen();
            void beginAttempt(quizId);
          }}
        />
      </div>,
    );
  }

  if (loading) {
    return wrapFocusShell(
      <div className="min-h-[75vh] flex flex-col items-center justify-center gap-3">
        <div className="h-10 w-10 rounded-full border-4 border-neutral-200 border-t-black animate-spin" />
        <p className="text-sm font-semibold text-neutral-600">
          Drawing randomized questions &amp; initializing secure session...
        </p>
      </div>,
    );
  }

  if (!quiz || !attempt || questions.length === 0) {
    return null;
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(selectedAnswers).length;
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const timerFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isCriticalTime = remainingSeconds <= 30;
  const isLowTime = remainingSeconds <= 120 && remainingSeconds > 30;

  return wrapFocusShell(
    <div className="space-y-4">
      {/* Live Proctoring Warning Banner */}
      {isProctored && warningBanner && (
        <div
          className={`rounded-2xl border p-4 flex items-start justify-between gap-3 shadow-sm ${
            isFlagged
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                isFlagged ? 'text-rose-600' : 'text-amber-600'
              }`}
            />
            <div>
              <p className="text-sm font-bold">{warningBanner}</p>
              <p className="text-xs opacity-85 mt-0.5">
                All focus transitions are recorded in the Audit Log and visible to your instructor.
              </p>
            </div>
          </div>
          <button
            onClick={dismissBanner}
            className="text-current opacity-70 hover:opacity-100"
            aria-label="Dismiss warning"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Assessment Bar */}
      <div className="q-card px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg font-bold text-neutral-950">{quiz.title}</h1>
            <ModeBadge mode={quiz.mode} />
          </div>
          <p className="text-xs text-neutral-500 mt-0.5 flex flex-wrap items-center gap-2">
            <span>
              Question {currentIndex + 1} of {questions.length} • {answeredCount}{' '}
              answered
            </span>
            {quiz.deadline_at && (
              <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                <CalendarClock className="h-3 w-3" />
                Closes {formatDeadline(quiz.deadline_at)}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {isProctored && (
            <>
              <div
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold ${
                  isFlagged
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : violationCount > 0
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>
                  Violations: {violationCount} / {violationThreshold}
                </span>
              </div>
              <button
                type="button"
                onClick={enterFullscreen}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  isFullscreen
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                    : 'bg-[#F3F4F3] hover:bg-[#EAECEB] text-neutral-700'
                }`}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {isFullscreen ? 'Fullscreen Active' : 'Enter Fullscreen'}
                </span>
              </button>
            </>
          )}

          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-mono text-sm font-bold ${
              isCriticalTime
                ? 'bg-rose-600 text-white animate-pulse'
                : isLowTime
                  ? 'bg-amber-50 text-amber-800 border border-amber-300'
                  : 'q-accent-pill text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{timerFormatted}</span>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        <div className="lg:col-span-8 q-card p-6 sm:p-7">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-black/[0.06]">
            <div className="flex items-center gap-2.5">
              <span className="q-accent-pill px-3 py-1 rounded-full text-xs font-bold">
                Q{currentIndex + 1}
              </span>
              <DifficultyBadge difficulty={currentQuestion.declared_difficulty} />
              <span className="text-xs font-medium text-slate-500">
                {currentQuestion.marks} {currentQuestion.marks === 1 ? 'mark' : 'marks'}
              </span>
            </div>
          </div>

          <div className="mt-5">
            <h2 className="text-lg font-semibold text-slate-900 leading-relaxed">
              {currentQuestion.question_text}
            </h2>

            {currentQuestion.image_url && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                <QuestionImage
                  src={currentQuestion.image_url}
                  alt="Question reference diagram"
                  className="max-h-72 mx-auto rounded-lg object-contain"
                />
              </div>
            )}

            <div className="mt-6 space-y-3">
              {currentQuestion.options.map((opt, idx) => {
                const selected =
                  selectedAnswers[currentQuestion.question_id] === opt.option_id;
                const letter = String.fromCharCode(65 + idx);
                return (
                  <button
                    key={opt.option_id}
                    type="button"
                    onClick={() =>
                      setSelectedAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.question_id]: opt.option_id,
                      }))
                    }
                    className={`w-full text-left p-4 rounded-2xl transition-all flex items-start gap-3.5 ${
                      selected
                        ? 'q-accent-choice-active shadow-xs'
                        : 'bg-[#F3F4F3] border-2 border-transparent hover:bg-[#EAECEB]'
                    }`}
                  >
                    <span
                      className={`h-7 w-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                        selected
                          ? 'q-accent-pill text-white'
                          : 'bg-white text-neutral-700'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="text-sm font-medium text-slate-800 pt-0.5 leading-relaxed">
                      {opt.option_text}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navigation Footer */}
          <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => switchQuestion(currentIndex - 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            {selectedAnswers[currentQuestion.question_id] && (
              <button
                type="button"
                onClick={() =>
                  setSelectedAnswers((prev) => {
                    const copy = { ...prev };
                    delete copy[currentQuestion.question_id];
                    return copy;
                  })
                }
                className="text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Clear Selection
              </button>
            )}

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => switchQuestion(currentIndex + 1)}
                className="q-accent-btn inline-flex items-center gap-1.5 px-5 py-2 text-white text-xs font-semibold"
              >
                <span>Next Question</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmSubmitOpen(true)}
                className="q-accent-btn inline-flex items-center gap-1.5 px-5 py-2 text-white text-xs font-semibold"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Finish &amp; Submit</span>
              </button>
            )}
          </div>
        </div>

        {/* Question Navigation Grid Sidebar */}
        <div className="lg:col-span-4 q-card p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Question Navigator
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Jump directly to any question
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = Boolean(selectedAnswers[q.question_id]);

              return (
                <button
                  key={q.question_id}
                  type="button"
                  onClick={() => switchQuestion(idx)}
                  className={`relative h-10 rounded-xl text-xs font-bold transition-all border ${
                    isCurrent
                      ? 'q-accent-pill ring-2 ring-offset-1 border-transparent text-white'
                      : isAnswered
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-[#F3F4F3] border-transparent text-neutral-600 hover:bg-[#EAECEB]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-emerald-100 border border-emerald-400 inline-block" />
                Answered
              </span>
              <span className="font-semibold">{answeredCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-slate-100 border border-slate-300 inline-block" />
                Unanswered
              </span>
              <span className="font-semibold">
                {questions.length - answeredCount}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              {shortcutsEnabled ? (
                <>
                  Shortcuts:{' '}
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-mono">
                    1
                  </kbd>
                  –
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-mono">
                    4
                  </kbd>{' '}
                  pick option,{' '}
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-mono">
                    ←
                  </kbd>
                  /
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-mono">
                    →
                  </kbd>{' '}
                  navigate
                </>
              ) : (
                'Keyboard shortcuts are disabled in your Profile Preferences.'
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => setConfirmSubmitOpen(true)}
            className="q-accent-btn w-full py-2.5 px-4 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{submitting ? 'Grading Attempt...' : 'Submit Assessment'}</span>
          </button>
        </div>
      </div>

      {/* Proctoring Readiness Modal for direct navigation */}
      <ProctoringReadinessModal
        open={Boolean(readinessQuiz)}
        title={readinessQuiz?.title ?? ''}
        durationMinutes={readinessQuiz?.duration_minutes}
        totalQuestions={readinessQuiz?.total_questions}
        passingScore={readinessQuiz?.passing_score}
        deadlineAt={readinessQuiz?.deadline_at}
        onCancel={() => {
          setReadinessQuiz(null);
          navigate('/student/explore', { replace: true });
        }}
        onConfirm={() => {
          if (!quizId) return;
          setReadinessQuiz(null);
          void requestExamFullscreen();
          void beginAttempt(quizId);
        }}
      />

      {/* Soft Bubbly Proctoring Focus Overlay */}
      {isProctored && isOutOfCompliance && !submitting && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="proctoring-countdown-title"
        >
          <div className="bg-white rounded-[32px] max-w-md w-full p-7 sm:p-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.16)] border border-black/[0.06] space-y-6">
            {/* Smooth Circular Countdown Ring */}
            <div className="relative mx-auto h-24 w-24 flex items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.24)"
                  strokeWidth="7"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke={remainingCountdownSeconds <= 5 ? '#e11d48' : '#f59e0b'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 42}
                  strokeDashoffset={
                    2 * Math.PI * 42 * (1 - remainingCountdownSeconds / 10)
                  }
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-extrabold text-neutral-950 tabular-nums">
                  {remainingCountdownSeconds}s
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2
                id="proctoring-countdown-title"
                className="text-xl font-extrabold tracking-tight text-neutral-950"
              >
                Resume Exam Session
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed max-w-xs mx-auto">
                {activeViolationReason === 'TAB_SWITCH'
                  ? 'You navigated away from the exam tab. Return to fullscreen to continue.'
                  : activeViolationReason === 'WINDOW_BLUR'
                    ? 'Focus shifted outside the assessment window. Re-enter fullscreen to continue.'
                    : 'Fullscreen mode is required while taking this exam.'}
              </p>
            </div>

            {/* Clean Segmented Strike Indicator */}
            <div className="q-surface-soft rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-bold text-neutral-900">
                  Strike {Math.min(violationCount, violationThreshold)} of{' '}
                  {violationThreshold}
                </span>
                <span className="font-semibold text-rose-600">
                  {violationCount >= violationThreshold
                    ? 'Submitting assessment...'
                    : `Next strike in ${secondsUntilNextStrike}s`}
                </span>
              </div>

              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, violationThreshold)}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: violationThreshold }).map((_, idx) => {
                  const activeStrike = idx < violationCount;
                  return (
                    <div
                      key={idx}
                      className={`h-2 rounded-full transition-colors ${
                        activeStrike ? 'bg-rose-500' : 'bg-slate-100 border border-black/[0.05]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void enterFullscreen()}
              className="q-accent-btn w-full py-3.5 px-6 text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2"
            >
              <Maximize2 className="h-4 w-4" />
              <span>Resume Exam in Fullscreen</span>
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmSubmitOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Submit Assessment?
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              You have answered{' '}
              <strong className="text-slate-900">
                {answeredCount} of {questions.length}
              </strong>{' '}
              questions.
            </p>
            {warnUnanswered && answeredCount < questions.length && (
              <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  You still have{' '}
                  <strong>{questions.length - answeredCount}</strong> unanswered
                  question(s). Unanswered items receive 0 marks upon submission.
                </span>
              </div>
            )}
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Continue Quiz
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(false)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
  );
};

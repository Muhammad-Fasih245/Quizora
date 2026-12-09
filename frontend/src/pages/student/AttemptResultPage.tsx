import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Lock,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { QuestionImage } from '../../components/QuestionImage';
import {
  AttemptStatusBadge,
  DifficultyBadge,
  ModeBadge,
} from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useWorkspaceSettings } from '../../context/WorkspaceSettingsContext';
import { QuizAttempt } from '../../types';

export const AttemptResultPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { showToast } = useToast();
  const { settings } = useWorkspaceSettings();
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect'>('all');

  useEffect(() => {
    if (!attemptId) return;
    api
      .get<QuizAttempt>(`/attempts/${attemptId}`)
      .then((res) => setAttempt(res.data))
      .catch((err) =>
        showToast('error', 'Could not load results', extractErrorMessage(err)),
      )
      .finally(() => setLoading(false));
  }, [attemptId, showToast]);

  const handleDownloadPdf = async () => {
    if (!attemptId) return;
    setDownloading(true);
    try {
      const response = await api.get(`/attempts/${attemptId}/pdf`, {
        params: { accent: settings.accent, theme: settings.theme },
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `quizora-scorecard-${attemptId.slice(0, 8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('success', 'Scorecard Downloaded', 'PDF certificate saved.');
    } catch (err) {
      showToast('error', 'Download Failed', extractErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-2xl bg-slate-200/70" />
        <div className="h-64 rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
        <p className="text-slate-600">Attempt result could not be found.</p>
        <Link
          to="/student"
          className="inline-block mt-4 text-sm font-semibold text-neutral-950 underline"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const answers = attempt.answers ?? [];
  const correctCount = answers.filter((a) => a.is_correct).length;
  const isWithheld =
    attempt.is_result_released === false ||
    attempt.status === 'FLAGGED_FOR_INSTRUCTOR' ||
    attempt.status === 'ESCALATED_TO_ADMIN';
  const isInvalidated = attempt.status === 'INVALIDATED';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/student"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-600 hover:text-neutral-950"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </Link>

        <button
          onClick={handleDownloadPdf}
          disabled={downloading || isWithheld}
          title={
            isWithheld
              ? 'PDF scorecard is withheld until integrity review completes'
              : 'Download PDF Scorecard'
          }
          className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold shadow-sm rounded-full transition-colors ${
            isWithheld
              ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              : 'q-accent-btn disabled:opacity-60 text-white'
          }`}
        >
          {isWithheld ? (
            <>
              <Lock className="h-4 w-4" />
              <span>PDF Scorecard Withheld</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              <span>
                {downloading ? 'Generating PDF...' : 'Download PDF Scorecard'}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Sleek Withheld Hold Banner */}
      {isWithheld && (
        <div className="rounded-3xl bg-[#141414] border border-amber-400/40 p-6 sm:p-7 text-white shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span>Proctoring Integrity Hold</span>
                <span>•</span>
                <span>
                  {attempt.status === 'ESCALATED_TO_ADMIN'
                    ? 'Escalated to Administrator'
                    : 'Awaiting Instructor Review'}
                </span>
              </div>
              <h2 className="text-xl font-extrabold tracking-tight text-white">
                Result Withheld — Under Integrity Review
              </h2>
              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed max-w-2xl">
                {attempt.violation_count} proctoring violations were recorded during this
                assessment (3 or more triggers mandatory review). Your submission has been
                safely recorded, and your numerical marks, answer review, and PDF Scorecard
                will appear once cleared by your Instructor or an Administrator.
              </p>
            </div>
          </div>
        </div>
      )}

      {!isWithheld && isInvalidated && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 flex items-start gap-3 text-rose-900">
          <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">
              Attempt Invalidated (0 Marks Awarded)
            </p>
            <p className="text-xs text-rose-800 mt-0.5">
              This attempt was invalidated following an administrative integrity review.
              {attempt.review_note ? ` Remark: "${attempt.review_note}"` : ''}
            </p>
          </div>
        </div>
      )}

      {!isWithheld && attempt.status === 'RELEASED' && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-3.5 flex items-start gap-3 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <span className="font-bold">Integrity Review Cleared:</span> Your marks have
            been officially released.
            {attempt.review_note ? ` Remark: "${attempt.review_note}"` : ''}
          </div>
        </div>
      )}

      {/* Hero Outcome Card */}
      <div className="q-card p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <ModeBadge mode={attempt.quiz?.mode ?? 'PRACTICE'} />
              <AttemptStatusBadge status={attempt.status} />
              <span className="text-xs text-slate-500">
                {attempt.quiz?.category?.name}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-2">
              {attempt.quiz?.title}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Submitted{' '}
              {attempt.submitted_at
                ? new Date(attempt.submitted_at).toLocaleString()
                : 'N/A'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500">
                Percentage
              </span>
              {isWithheld ? (
                <p className="text-sm font-bold text-amber-700 mt-2">Withheld</p>
              ) : (
                <p
                  className={`text-2xl font-extrabold mt-0.5 ${
                    attempt.passed ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {(attempt.percentage ?? 0).toFixed(1)}%
                </p>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500">
                Marks
              </span>
              {isWithheld ? (
                <p className="text-sm font-bold text-amber-700 mt-2">Hidden</p>
              ) : (
                <p className="text-2xl font-extrabold text-slate-900 mt-0.5">
                  {attempt.score ?? 0}/{attempt.total_marks}
                </p>
              )}
            </div>
            <div className="rounded-xl bg-neutral-50 border border-neutral-200 px-4 py-3 text-center">
              <span className="text-[11px] font-bold uppercase text-neutral-400">
                Accuracy
              </span>
              {isWithheld ? (
                <p className="text-sm font-bold text-amber-700 mt-2">Pending</p>
              ) : (
                <p className="text-2xl font-extrabold text-neutral-950 mt-0.5 tabular-nums">
                  {correctCount}/{answers.length}
                </p>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500">
                Violations
              </span>
              <p
                className={`text-2xl font-extrabold mt-0.5 ${
                  attempt.violation_count >= 3
                    ? 'text-rose-600'
                    : attempt.violation_count > 0
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {attempt.violation_count}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Proctoring Integrity Events (if any violations) */}
      {(attempt.proctoring_logs ?? []).some((l) =>
        ['TAB_SWITCH', 'WINDOW_BLUR', 'FULLSCREEN_EXIT'].includes(l.action_type),
      ) && (
        <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-5">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm mb-3">
            <ShieldAlert className="h-4.5 w-4.5 text-amber-600" />
            <span>Proctoring Integrity Events</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(attempt.proctoring_logs ?? [])
              .filter((l) =>
                ['TAB_SWITCH', 'WINDOW_BLUR', 'FULLSCREEN_EXIT'].includes(
                  l.action_type,
                ),
              )
              .map((log) => (
                <span
                  key={log.log_id}
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs font-medium text-amber-900"
                >
                  {log.action_type} •{' '}
                  {new Date(log.created_at).toLocaleTimeString()}
                </span>
              ))}
          </div>
        </div>
      )}

      {/* Detailed Question & Explanation Review */}
      {isWithheld ? (
        <div className="q-card p-8 text-center space-y-2">
          <Lock className="h-7 w-7 text-amber-600 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            Answer Breakdown Locked Pending Review
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Detailed question correctness, explanations, and official marks will appear here once your assessment clears integrity review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">
            Question-by-Question Review
          </h2>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setReviewFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                reviewFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Questions ({answers.length})
            </button>
            <button
              type="button"
              onClick={() => setReviewFilter('incorrect')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                reviewFilter === 'incorrect'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Incorrect Only ({answers.filter((a) => !a.is_correct).length})
            </button>
          </div>
        </div>

        {(() => {
          const indexedAnswers = answers.map((ans, idx) => ({ ans, idx }));
          const visibleAnswers =
            reviewFilter === 'incorrect'
              ? indexedAnswers.filter(({ ans }) => !ans.is_correct)
              : indexedAnswers;

          if (visibleAnswers.length === 0) {
            return (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-center">
                <p className="text-sm font-semibold text-emerald-900">
                  Perfect accuracy! You have no incorrect answers to review.
                </p>
              </div>
            );
          }

          return visibleAnswers.map(({ ans, idx }) => {
            const isSkipped = ans.selected_option_id === null;

            return (
              <div
                key={ans.answer_id}
                className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                      Q{idx + 1}
                    </span>
                    <DifficultyBadge difficulty={ans.question.declared_difficulty} />
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {ans.time_spent_seconds}s
                    </span>
                  </div>

                  {ans.is_correct ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Correct (+{ans.question.marks})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                      <XCircle className="h-3.5 w-3.5" />
                      {isSkipped ? 'Skipped (0)' : 'Incorrect (0)'}
                    </span>
                  )}
                </div>

                <p className="text-base font-semibold text-slate-900">
                  {ans.question.question_text}
                </p>

                {ans.question.image_url && (
                  <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                    <QuestionImage
                      src={ans.question.image_url}
                      alt="Question diagram"
                      className="max-h-64 mx-auto rounded-lg object-contain"
                    />
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ans.question.options.map((opt) => {
                    const isSelected = ans.selected_option_id === opt.option_id;
                    const isCorrectOpt = opt.is_correct === true;

                    let style = 'border-slate-200 bg-slate-50/50 text-slate-700';
                    if (isCorrectOpt) {
                      style =
                        'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold';
                    } else if (isSelected && !isCorrectOpt) {
                      style =
                        'border-rose-300 bg-rose-50 text-rose-900 font-semibold';
                    }

                    return (
                      <div
                        key={opt.option_id}
                        className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${style}`}
                      >
                        <span>{opt.option_text}</span>
                        {isCorrectOpt && (
                          <span className="text-[10px] uppercase tracking-wide font-bold text-emerald-700 shrink-0">
                            Answer
                          </span>
                        )}
                        {isSelected && !isCorrectOpt && (
                          <span className="text-[10px] uppercase tracking-wide font-bold text-rose-700 shrink-0">
                            Your Choice
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {ans.question.explanation && (
                  <div className="mt-4 rounded-xl bg-neutral-50 border border-neutral-200 p-3.5 flex items-start gap-2.5 text-xs text-neutral-900">
                    <Info className="h-4 w-4 text-neutral-900 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Explanation: </span>
                      <span>{ans.question.explanation}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          });
        })()}
        </div>
      )}
    </div>
  );
};

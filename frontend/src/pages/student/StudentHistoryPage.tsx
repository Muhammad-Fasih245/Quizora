import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  Lock,
  Play,
  Search,
  ShieldAlert,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { CategoryIcon } from '../../components/CategoryIcon';
import { AttemptStatusBadge, ModeBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useWorkspaceSettings } from '../../context/WorkspaceSettingsContext';
import { QuizAttempt, QuizMode } from '../../types';

type OutcomeFilter = 'ALL' | 'PASSED' | 'FAILED' | 'FLAGGED' | 'IN_PROGRESS';
type SortOption = 'newest' | 'highest' | 'lowest';

export const StudentHistoryPage: React.FC = () => {
  const { showToast } = useToast();
  const { settings } = useWorkspaceSettings();
  const navigate = useNavigate();

  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'ALL' | QuizMode>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  useEffect(() => {
    api
      .get<QuizAttempt[]>('/attempts/my')
      .then((res) => setAttempts(res.data))
      .catch((err) =>
        showToast('error', 'Failed to load history', extractErrorMessage(err)),
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  const downloadPdf = async (
    e: React.MouseEvent,
    attemptId: string,
  ) => {
    e.stopPropagation();
    setDownloadingId(attemptId);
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
    } catch (err) {
      showToast('error', 'PDF Download Failed', extractErrorMessage(err));
    } finally {
      setDownloadingId(null);
    }
  };

  const stats = useMemo(() => {
    const proctoredCompleted = attempts.filter(
      (a) =>
        a.submitted_at &&
        a.quiz?.mode !== 'PRACTICE' &&
        a.is_result_released !== false,
    );
    const practiceRuns = attempts.filter((a) => a.quiz?.mode === 'PRACTICE');
    const passedExams = proctoredCompleted.filter((a) => Boolean(a.passed));
    const avgExam =
      proctoredCompleted.length > 0
        ? proctoredCompleted.reduce((s, a) => s + (a.percentage ?? 0), 0) /
          proctoredCompleted.length
        : 0;
    return {
      total: attempts.length,
      passedExams: passedExams.length,
      totalExams: proctoredCompleted.length,
      practiceCount: practiceRuns.length,
      avgExam,
    };
  }, [attempts]);

  const filteredAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = attempts.filter((a) => {
      if (modeFilter !== 'ALL' && a.quiz?.mode !== modeFilter) return false;
      if (
        outcomeFilter === 'PASSED' &&
        (!a.submitted_at || a.is_result_released === false || !a.passed)
      ) {
        return false;
      }
      if (
        outcomeFilter === 'FAILED' &&
        (!a.submitted_at || a.is_result_released === false || a.passed !== false)
      ) {
        return false;
      }
      if (
        outcomeFilter === 'FLAGGED' &&
        ![
          'FLAGGED',
          'FLAGGED_FOR_INSTRUCTOR',
          'ESCALATED_TO_ADMIN',
          'INVALIDATED',
        ].includes(a.status)
      ) {
        return false;
      }
      if (outcomeFilter === 'IN_PROGRESS' && a.status !== 'IN_PROGRESS') {
        return false;
      }
      if (q) {
        const hay =
          `${a.quiz?.title ?? ''} ${a.quiz?.category?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest') return (b.percentage ?? -1) - (a.percentage ?? -1);
      if (sortBy === 'lowest') return (a.percentage ?? 999) - (b.percentage ?? 999);
      return (
        new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
      );
    });
  }, [attempts, search, modeFilter, outcomeFilter, sortBy]);

  const hasFilters =
    search.trim() !== '' || modeFilter !== 'ALL' || outcomeFilter !== 'ALL';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            My Attempt History
          </h1>
          <p className="text-sm text-slate-500">
            Search, filter, inspect question breakdowns, and download PDF certificates.
          </p>
        </div>
        <Link
          to="/student/explore"
          className="q-accent-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-white text-xs font-semibold shadow-xs self-start sm:self-auto"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Explore Quizzes</span>
        </Link>
      </div>

      {/* Mini KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="q-card p-4 flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <ClipboardList className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Total Runs
            </span>
            <p className="text-2xl font-extrabold text-neutral-950 mt-0.5 tabular-nums">
              {stats.total}
            </p>
          </div>
        </div>

        <div className="q-card p-4 flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Award className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Proctored Passed
            </span>
            <p className="text-2xl font-extrabold text-neutral-950 mt-0.5 tabular-nums">
              {stats.passedExams}
              <span className="text-xs font-normal text-neutral-400 ml-1">
                / {stats.totalExams}
              </span>
            </p>
          </div>
        </div>

        <div className="q-card p-4 flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <TrendingUp className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Exam Average
            </span>
            <p className="text-2xl font-extrabold text-neutral-950 mt-0.5 tabular-nums">
              {stats.avgExam.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="q-card p-4 flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Practice Drills
            </span>
            <p className="text-2xl font-extrabold text-neutral-950 mt-0.5 tabular-nums">
              {stats.practiceCount}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <div className="q-card p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by quiz title or course..."
              className="q-input w-full pl-10 pr-8 py-2.5 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: 'ALL', label: 'All Modes' },
                { value: 'PROCTORED_EXAM', label: 'Proctored' },
                { value: 'PRACTICE', label: 'Practice' },
              ] as const
            ).map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setModeFilter(m.value)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                  modeFilter === m.value
                    ? 'q-accent-pill text-white shadow-xs'
                    : 'bg-[#F3F4F3] text-neutral-600 hover:bg-[#EAECEB]'
                }`}
              >
                {m.label}
              </button>
            ))}

            <div className="inline-flex items-center gap-1.5 pl-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-neutral-400" />
              <select
                aria-label="Sort attempts"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="q-input px-3 py-1.5 text-xs font-semibold"
              >
                <option value="newest">Newest First</option>
                <option value="highest">Highest Score</option>
                <option value="lowest">Lowest Score</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.06]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: 'ALL', label: 'All Results' },
                { value: 'PASSED', label: 'Passed' },
                { value: 'FAILED', label: 'Failed' },
                { value: 'FLAGGED', label: 'Flagged' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
              ] as const
            ).map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setOutcomeFilter(o.value)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  outcomeFilter === o.value
                    ? o.value === 'FLAGGED'
                      ? 'bg-rose-600 text-white'
                      : 'q-accent-pill text-white'
                    : 'bg-[#F3F4F3] text-neutral-600 hover:bg-[#EAECEB]'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-neutral-500">
            Showing <strong className="text-neutral-900">{filteredAttempts.length}</strong> of {attempts.length}
          </span>
        </div>
      </div>

      {/* Interactive Table */}
      <div className="q-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Assessment</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Mode</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Score &amp; Result</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Integrity &amp; Date</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [1, 2, 3, 4].map((row) => (
                  <tr key={row} className="animate-pulse">
                    <td className="px-5 py-4">
                      <div className="space-y-1.5">
                        <div className="h-4 w-44 rounded bg-slate-200" />
                        <div className="h-3 w-28 rounded bg-slate-100" />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-6 w-24 rounded-full bg-slate-200" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-6 w-28 rounded bg-slate-200" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-6 w-32 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="h-8 w-32 ml-auto rounded-xl bg-slate-200" />
                    </td>
                  </tr>
                ))
              ) : filteredAttempts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      {hasFilters
                        ? 'No quiz attempts match your filters.'
                        : 'No attempts recorded yet. Head to Explore Quizzes to start!'}
                    </p>
                    {hasFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setModeFilter('ALL');
                          setOutcomeFilter('ALL');
                        }}
                        className="mt-2 text-xs font-semibold text-neutral-950 hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredAttempts.map((a) => {
                  const isInProgress = a.status === 'IN_PROGRESS';
                  const isWithheld =
                    a.is_result_released === false ||
                    a.status === 'FLAGGED_FOR_INSTRUCTOR' ||
                    a.status === 'ESCALATED_TO_ADMIN';
                  const targetRoute = isInProgress
                    ? `/student/quiz/${a.quiz_id}`
                    : `/student/results/${a.attempt_id}`;

                  return (
                    <tr
                      key={a.attempt_id}
                      onClick={() => navigate(targetRoute)}
                      className="group cursor-pointer transition-colors duration-150 hover:bg-neutral-50"
                    >
                      {/* Assessment + Category */}
                      <td className="px-5 py-3.5 max-w-xs">
                        <p className="font-semibold text-neutral-950 group-hover:underline transition-colors line-clamp-1">
                          {a.quiz?.title ?? 'Assessment'}
                        </p>
                        <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-neutral-500">
                          <CategoryIcon
                            icon={a.quiz?.category?.icon}
                            className="h-3.5 w-3.5 text-neutral-700 shrink-0"
                          />
                          <span className="truncate">
                            {a.quiz?.category?.name ?? 'General'}
                          </span>
                        </div>
                      </td>

                      {/* Mode */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <ModeBadge mode={a.quiz?.mode ?? 'PRACTICE'} />
                      </td>

                      {/* Score + Pass/Fail */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {isInProgress ? (
                          <span className="text-xs font-semibold text-neutral-900">
                            Session in progress
                          </span>
                        ) : isWithheld ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#141414] text-amber-300 text-xs font-semibold">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Result Withheld • Under Integrity Review
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 tabular-nums">
                              {(a.percentage ?? 0).toFixed(1)}%
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              ({a.score ?? 0}/{a.total_marks})
                            </span>
                            {a.passed ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                <CheckCircle2 className="h-3 w-3" />
                                Pass
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                                <XCircle className="h-3 w-3" />
                                Fail
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Status + Violations + Date */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <AttemptStatusBadge status={a.status} />
                          {a.violation_count > 0 && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                                a.violation_count >= 3
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              <ShieldAlert className="h-3 w-3" />
                              {a.violation_count}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                          <Calendar className="h-3 w-3" />
                          {new Date(a.started_at).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </p>
                      </td>

                      {/* Actions */}
                      <td
                        className="px-5 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            to={targetRoute}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3F4F3] hover:bg-[#EAECEB] text-neutral-900 text-xs font-semibold whitespace-nowrap transition-all"
                          >
                            {isInProgress ? (
                              <>
                                <Play className="h-3.5 w-3.5" />
                                <span>Resume</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                <span>{isWithheld ? 'Status' : 'Review'}</span>
                              </>
                            )}
                          </Link>
                          {a.submitted_at && (
                            <button
                              type="button"
                              disabled={
                                isWithheld || downloadingId === a.attempt_id
                              }
                              title={
                                isWithheld
                                  ? 'PDF scorecard withheld pending integrity review'
                                  : 'Download PDF Scorecard'
                              }
                              onClick={(e) => void downloadPdf(e, a.attempt_id)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold whitespace-nowrap transition-all ${
                                isWithheld
                                  ? 'border-neutral-200 bg-neutral-100 text-neutral-400 cursor-not-allowed'
                                  : 'border-black/[0.08] bg-white hover:bg-[#F3F4F3] text-neutral-800 disabled:opacity-50'
                              }`}
                            >
                              {isWithheld ? (
                                <>
                                  <Lock className="h-3.5 w-3.5" />
                                  <span>Withheld</span>
                                </>
                              ) : (
                                <>
                                  <Download className="h-3.5 w-3.5" />
                                  <span>
                                    {downloadingId === a.attempt_id
                                      ? 'Saving...'
                                      : 'PDF'}
                                  </span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart2,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, extractErrorMessage } from '../../api/client';
import {
  AttemptStatusBadge,
  DifficultyBadge,
  ModeBadge,
} from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { AuditLog, DifficultyDriftItem } from '../../types';
import { getSoftAvatarClass, getUserInitials } from '../../utils/avatar';
import { EDTECH_PALETTE } from '../../utils/charts';

interface InstructorAnalyticsResponse {
  kpis: {
    total_quizzes: number;
    published_quizzes: number;
    total_attempts: number;
    average_score: number;
    pass_rate: number;
    flagged_attempts: number;
  };
  pass_fail_breakdown: Array<{ name: string; value: number }>;
  score_distribution: Array<{ range: string; count: number }>;
  category_performance: Array<{
    category_name: string;
    attempts: number;
    average_score: number;
  }>;
  recent_attempts: Array<{
    attempt_id: string;
    student_name: string;
    student_email: string;
    quiz_title: string;
    mode: string;
    percentage: number;
    passed: boolean;
    status: string;
    violation_count: number;
    submitted_at: string;
  }>;
}

interface DriftReportResponse {
  total_questions: number;
  evaluated_questions: number;
  drift_count: number;
  items: DifficultyDriftItem[];
}

export const InstructorAnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [analytics, setAnalytics] =
    useState<InstructorAnalyticsResponse | null>(null);
  const [driftReport, setDriftReport] = useState<DriftReportResponse | null>(
    null,
  );
  const [proctoringLogs, setProctoringLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [recalibrating, setRecalibrating] = useState(false);
  const [acceptingQuestionId, setAcceptingQuestionId] = useState<string | null>(
    null,
  );
  const [showDriftedOnly, setShowDriftedOnly] = useState(true);
  const [actionFilter, setActionFilter] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, dRes, pRes] = await Promise.all([
        api.get<InstructorAnalyticsResponse>('/attempts/analytics/instructor'),
        api.get<DriftReportResponse>('/ai/difficulty-drift'),
        api.get<AuditLog[]>('/proctoring/logs', {
          params: actionFilter ? { actionType: actionFilter } : {},
        }),
      ]);
      setAnalytics(aRes.data);
      setDriftReport(dRes.data);
      setProctoringLogs(pRes.data);
    } catch (err) {
      showToast('error', 'Failed to load hub data', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [actionFilter, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRecalibrate = async () => {
    setRecalibrating(true);
    try {
      const { data } = await api.post<{ updated: number }>('/ai/recalibrate');
      showToast(
        'success',
        'AI Recalibration Complete',
        `Updated predictions across ${data.updated} question(s).`,
      );
      await loadAll();
    } catch (err) {
      showToast('error', 'Recalibration Failed', extractErrorMessage(err));
    } finally {
      setRecalibrating(false);
    }
  };

  const handleAcceptAiCalibration = async (item: DifficultyDriftItem) => {
    setAcceptingQuestionId(item.question_id);
    try {
      await api.patch(`/questions/${item.question_id}/accept-ai-difficulty`);
      showToast(
        'success',
        'AI Calibration Applied',
        `Updated declared difficulty to ${item.ai_predicted_difficulty}.`,
      );
      await loadAll();
    } catch (err) {
      showToast(
        'error',
        'Failed to apply AI calibration',
        extractErrorMessage(err),
      );
    } finally {
      setAcceptingQuestionId(null);
    }
  };

  if (loading && !analytics) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-3xl bg-neutral-200/70" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-neutral-200/70" />
          ))}
        </div>
        <div className="h-80 rounded-2xl bg-neutral-200/70" />
      </div>
    );
  }

  const kpis = analytics?.kpis ?? {
    total_quizzes: 0,
    published_quizzes: 0,
    total_attempts: 0,
    average_score: 0,
    pass_rate: 0,
    flagged_attempts: 0,
  };

  const driftItems = (driftReport?.items ?? []).filter((item) =>
    showDriftedOnly ? item.has_drift : item.ai_predicted_difficulty !== null,
  );

  const PIE_COLORS = ['#10b981', '#e11d48'];

  const hasNoCourses =
    user?.role === 'INSTRUCTOR' && (user.assignedCategories?.length ?? 0) === 0;
  const showAiDriftBadges = user?.preferences?.showAiDriftBadges !== false;
  const showProctoringAlerts = user?.preferences?.showProctoringAlerts !== false;
  const initials = getUserInitials(user?.full_name);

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

      {/* Calm Accent-Tinted Hero Banner */}
      <div className="q-hero-banner p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-white/75">
            Instructor Analytics &amp; Integrity Hub
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1.5">
            Ready, {user?.full_name}?
          </h1>
          <p className="text-sm text-white/85 mt-1.5 max-w-xl">
            Manage your allotted courses, assessments, and live integrity.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={handleRecalibrate}
              disabled={recalibrating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-neutral-100 disabled:opacity-60 text-neutral-950 text-xs font-semibold shadow-xs transition-colors"
            >
              <RefreshCw
                className={`h-4 w-4 ${recalibrating ? 'animate-spin' : ''}`}
                style={{ color: 'var(--q-accent)' }}
              />
              <span>
                {recalibrating ? 'Recalibrating...' : 'Recalibrate AI Predictions'}
              </span>
            </button>
            <Link
              to="/instructor/quizzes"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
            >
              <span>Open Quiz Builder</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <Link
          to="/instructor/settings"
          title="Open Profile & Settings"
          className={`h-16 w-16 sm:h-20 sm:w-20 rounded-full font-extrabold text-xl sm:text-2xl flex items-center justify-center shrink-0 hover:scale-105 transition-transform self-start sm:self-center shadow-md ${getSoftAvatarClass(user?.avatar_color)}`}
        >
          {initials}
        </Link>
      </div>

      {/* Bubbly KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Completed Attempts
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {kpis.total_attempts}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Across {kpis.published_quizzes} published quizzes
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Class Average
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {kpis.average_score.toFixed(1)}%
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Platform cohort mean
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Pass Rate
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {kpis.pass_rate.toFixed(1)}%
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Meeting quiz passing thresholds
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div
              className={`h-11 w-11 rounded-full flex items-center justify-center shrink-0 ${
                showProctoringAlerts
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Flagged Exams
              </span>
              <p
                className={`text-2xl font-extrabold tracking-tight mt-1 tabular-nums ${
                  showProctoringAlerts && kpis.flagged_attempts > 0
                    ? 'text-rose-600'
                    : 'text-neutral-950'
                }`}
              >
                {kpis.flagged_attempts}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            {showAiDriftBadges
              ? `${driftReport?.drift_count ?? 0} AI difficulty drift alerts`
              : 'AI drift alert badges muted in Settings'}
          </p>
        </div>
      </div>

      {/* Multi-Color Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 q-card p-6">
          <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
            Pass vs Fail Breakdown
          </h2>
          <p className="text-xs text-neutral-500 mb-4">
            Overall assessment outcome distribution
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics?.pass_fail_breakdown ?? []}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={4}
                >
                  {(analytics?.pass_fail_breakdown ?? []).map((_entry, idx) => (
                    <Cell
                      key={idx}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend
                  verticalAlign="bottom"
                  height={28}
                  formatter={(value) => (
                    <span className="text-xs font-semibold text-neutral-700">
                      {value}
                    </span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-8 q-card p-6">
          <div className="flex items-center gap-2 mb-1">
            <BarChart2 className="h-4.5 w-4.5 text-blue-600" />
            <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
              Score Distribution Histogram
            </h2>
          </div>
          <p className="text-xs text-neutral-500 mb-4">
            Frequency of student scores across percentage bands
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics?.score_distribution ?? []}
                margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="range" tick={{ fill: '#525252', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#737373', fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Attempts" radius={[8, 8, 0, 0]}>
                  {(analytics?.score_distribution ?? []).map((entry, idx) => (
                    <Cell
                      key={entry.range}
                      fill={EDTECH_PALETTE[idx % EDTECH_PALETTE.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Difficulty Drift Monitor */}
      <div className="q-card overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
                AI Difficulty Drift Monitor
              </h2>
              <p className="text-xs text-neutral-500">
                Highlights questions where empirical AI difficulty differs from instructor-declared difficulty ({driftReport?.drift_count ?? 0} drifted of {driftReport?.evaluated_questions ?? 0} evaluated)
              </p>
            </div>
          </div>

          <div className="flex rounded-full bg-[#F3F4F3] p-1 text-xs font-semibold self-start sm:self-auto">
            <button
              onClick={() => setShowDriftedOnly(true)}
              className={`px-4 py-1.5 rounded-full transition-all ${
                showDriftedOnly
                  ? 'q-accent-pill text-white shadow-xs'
                  : 'text-neutral-600'
              }`}
            >
              Drifted Only ({driftReport?.drift_count ?? 0})
            </button>
            <button
              onClick={() => setShowDriftedOnly(false)}
              className={`px-4 py-1.5 rounded-full transition-all ${
                !showDriftedOnly
                  ? 'q-accent-pill text-white shadow-xs'
                  : 'text-neutral-600'
              }`}
            >
              All Evaluated
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
              <tr>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Question</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Category</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Declared vs AI Predicted</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Confidence</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Error / Skip Rate</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap text-right">Avg Time</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {driftItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-neutral-500">
                    No difficulty drift items detected in current view.
                  </td>
                </tr>
              ) : (
                driftItems.slice(0, 15).map((item) => (
                  <tr
                    key={item.question_id}
                    className={`transition-colors ${
                      showAiDriftBadges && item.has_drift
                        ? 'bg-amber-50/40 hover:bg-amber-50/80'
                        : 'hover:bg-neutral-50'
                    }`}
                  >
                    <td className="px-4 sm:px-5 py-3.5 min-w-[200px] max-w-xs">
                      <p
                        className="text-xs font-semibold text-neutral-950 line-clamp-2"
                        title={item.question_text}
                      >
                        {item.question_text}
                      </p>
                      <span className="text-[11px] text-neutral-400 tabular-nums">
                        n = {item.sample_count} responses
                      </span>
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs text-neutral-600 whitespace-nowrap">
                      <span
                        className="inline-block max-w-[160px] truncate align-bottom"
                        title={item.category_name}
                      >
                        {item.category_name}
                      </span>
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 flex-nowrap">
                        <DifficultyBadge difficulty={item.declared_difficulty} />
                        <ArrowRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                        <DifficultyBadge
                          difficulty={
                            item.ai_predicted_difficulty ?? item.declared_difficulty
                          }
                        />
                        {showAiDriftBadges && item.has_drift && (
                          <span className="ml-1 inline-flex items-center gap-0.5 text-[10px] font-bold uppercase text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                            <AlertTriangle className="h-2.5 w-2.5 shrink-0" /> Drift
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs font-bold text-neutral-950 whitespace-nowrap tabular-nums">
                      {item.ai_confidence !== null
                        ? `${(item.ai_confidence * 100).toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs text-neutral-700 whitespace-nowrap tabular-nums">
                      {(item.error_rate * 100).toFixed(1)}% err •{' '}
                      {(item.skip_rate * 100).toFixed(1)}% skip
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs text-neutral-700 font-mono whitespace-nowrap tabular-nums text-right">
                      {item.avg_time_seconds.toFixed(1)}s
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap text-right">
                      {item.has_drift && item.ai_predicted_difficulty ? (
                        <button
                          type="button"
                          disabled={acceptingQuestionId === item.question_id}
                          onClick={() => void handleAcceptAiCalibration(item)}
                          className="q-accent-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {acceptingQuestionId === item.question_id
                              ? 'Applying...'
                              : 'Apply AI Calibration'}
                          </span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          Aligned
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Proctoring Violation Audit Log Viewer */}
      <div className="q-card overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
                Proctoring Violation Audit Log
              </h2>
              <p className="text-xs text-neutral-500">
                Real-time browser focus, tab-switch, and fullscreen integrity events
                {!showProctoringAlerts && (
                  <>
                    {' '}
                    ·{' '}
                    <Link
                      to="/instructor/settings?tab=preferences"
                      className="text-neutral-900 underline font-medium"
                    >
                      Violation alerts muted in Settings
                    </Link>
                  </>
                )}
              </p>
            </div>
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="q-input px-4 py-2 text-xs font-semibold"
          >
            <option value="">All Violation Types</option>
            <option value="TAB_SWITCH">TAB_SWITCH</option>
            <option value="WINDOW_BLUR">WINDOW_BLUR</option>
            <option value="FULLSCREEN_EXIT">FULLSCREEN_EXIT</option>
            <option value="PROLONGED_ABSENCE_5S">PROLONGED_ABSENCE_5S</option>
            <option value="PROLONGED_ABSENCE_10S">PROLONGED_ABSENCE_10S</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
              <tr>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Student</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Assessment</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Violation Event</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Total Violations</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Attempt Status</th>
                <th className="px-4 sm:px-5 py-3 whitespace-nowrap">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {proctoringLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-neutral-500">
                    No proctoring violations logged for the current filter.
                  </td>
                </tr>
              ) : (
                proctoringLogs.slice(0, 20).map((log) => (
                  <tr key={log.log_id} className="hover:bg-neutral-50 transition-colors">
                    <td className="px-4 sm:px-5 py-3.5 min-w-[160px] max-w-[210px]">
                      <p
                        className="text-xs font-bold text-neutral-950 truncate"
                        title={log.user?.full_name ?? 'Student'}
                      >
                        {log.user?.full_name ?? 'Student'}
                      </p>
                      <p
                        className="text-[11px] text-neutral-500 truncate"
                        title={log.user?.email}
                      >
                        {log.user?.email}
                      </p>
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs text-neutral-700 min-w-[160px] max-w-[220px]">
                      <div
                        className="font-medium truncate"
                        title={log.attempt?.quiz?.title ?? 'Proctored Quiz'}
                      >
                        {log.attempt?.quiz?.title ?? 'Proctored Quiz'}
                      </div>
                      {log.attempt?.quiz?.mode && (
                        <div className="mt-1">
                          <ModeBadge mode={log.attempt.quiz.mode} />
                        </div>
                      )}
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap">
                      <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold whitespace-nowrap">
                        {log.action_type}
                      </span>
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs font-bold text-neutral-950 whitespace-nowrap tabular-nums">
                      {log.attempt?.violation_count ?? '—'}
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 whitespace-nowrap">
                      {log.attempt?.status ? (
                        <AttemptStatusBadge status={log.attempt.status} />
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 sm:px-5 py-3.5 text-xs text-neutral-500 whitespace-nowrap tabular-nums">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

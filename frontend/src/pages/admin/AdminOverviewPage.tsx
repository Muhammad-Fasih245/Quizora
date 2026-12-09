import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  Users,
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
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { AiModelMetrics } from '../../types';
import { getSoftAvatarClass, getUserInitials } from '../../utils/avatar';
import { EDTECH_PALETTE, getRoleChartColor } from '../../utils/charts';

interface AdminOverview {
  total_users: number;
  users_by_role: Array<{ role: string; count: number }>;
  total_categories: number;
  total_quizzes: number;
  published_quizzes: number;
  total_questions: number;
  total_attempts: number;
  flagged_attempts: number;
  average_platform_score: number;
  total_audit_logs: number;
}

export const AdminOverviewPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [aiMetrics, setAiMetrics] = useState<AiModelMetrics | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'ai'>('overview');
  const [loading, setLoading] = useState(true);
  const [recalibrating, setRecalibrating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, metricsRes] = await Promise.all([
        api.get<AdminOverview>('/admin/overview'),
        api.get<AiModelMetrics>('/ai/metrics'),
      ]);
      setOverview(overviewRes.data);
      setAiMetrics(metricsRes.data);
    } catch (err) {
      showToast('error', 'Failed to load overview', extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleGlobalRecalibration = async () => {
    setRecalibrating(true);
    try {
      const { data } = await api.post<{
        updated: number;
        drift_count?: number;
        source?: string;
      }>('/ai/recalibrate');
      showToast(
        'success',
        'Global AI Recalibration Complete',
        `Updated ${data.updated} question(s) (${data.drift_count ?? 0} difficulty drifts detected).`,
      );
      await loadData();
    } catch (err) {
      showToast(
        'error',
        'Global Recalibration Failed',
        extractErrorMessage(err),
      );
    } finally {
      setRecalibrating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-3xl bg-neutral-200/70" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-neutral-200/70" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-neutral-200/70" />
      </div>
    );
  }

  const initials = getUserInitials(user?.full_name);
  const softAvatarClass = getSoftAvatarClass(user?.avatar_color);
  const resourceData = [
    { name: 'Categories', count: overview?.total_categories ?? 0 },
    { name: 'Quizzes', count: overview?.total_quizzes ?? 0 },
    { name: 'Questions', count: overview?.total_questions ?? 0 },
    { name: 'Attempts', count: overview?.total_attempts ?? 0 },
  ];

  const featureLabelMap: Record<string, string> = {
    error_rate: 'Error Rate',
    normalized_time: 'Normalized Time',
    skip_rate: 'Skip Rate',
    discrimination_index: 'Discrimination Index',
  };

  const featureImportanceData = Object.entries(
    aiMetrics?.feature_importances ?? {},
  ).map(([key, value]) => ({
    feature: featureLabelMap[key] ?? key,
    importancePct: Math.round(value * 1000) / 10,
  }));

  return (
    <div className="space-y-6">
      {/* Calm Accent-Tinted Hero Banner */}
      <div className="q-hero-banner p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-white/75">
            Platform Administration Console
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1.5">
            Ready, {user?.full_name}?
          </h1>
          <p className="text-sm text-white/85 mt-1.5 max-w-xl">
            System-wide governance metrics, RBAC user permissions, course allotment, and proctoring integrity telemetry.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-neutral-100 text-neutral-950 font-semibold text-xs shadow-xs transition-colors"
            >
              <Users className="h-4 w-4" style={{ color: 'var(--q-accent)' }} />
              <span>Manage Users &amp; Roles</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/admin/audit-logs"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
            >
              <span>Inspect Audit Logs</span>
            </Link>
            <button
              type="button"
              onClick={() => setActiveTab('ai')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
            >
              <BrainCircuit className="h-4 w-4" />
              <span>AI Model &amp; Telemetry</span>
            </button>
          </div>
        </div>

        <Link
          to="/admin/settings"
          title="Open Profile & Settings"
          className={`h-16 w-16 sm:h-20 sm:w-20 rounded-full font-extrabold text-xl sm:text-2xl flex items-center justify-center shrink-0 hover:scale-105 transition-transform self-start sm:self-center shadow-md ${softAvatarClass}`}
        >
          {initials}
        </Link>
      </div>

      {/* Section Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-[#F3F4F3] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-1.5 rounded-full transition-colors ${
              activeTab === 'overview'
                ? 'q-accent-pill text-white shadow-xs'
                : 'text-neutral-600 hover:text-neutral-950'
            }`}
          >
            Platform Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full transition-colors ${
              activeTab === 'ai'
                ? 'q-accent-pill text-white shadow-xs'
                : 'text-neutral-600 hover:text-neutral-950'
            }`}
          >
            <BrainCircuit className="h-3.5 w-3.5" />
            <span>AI Model &amp; Telemetry</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleGlobalRecalibration()}
          disabled={recalibrating}
          className="q-accent-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-xs disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${recalibrating ? 'animate-spin' : ''}`}
          />
          <span>
            {recalibrating
              ? 'Running Global Calibration...'
              : 'Run Global AI Recalibration'}
          </span>
        </button>
      </div>

      {activeTab === 'overview' ? (
        <>
          {/* Bubbly KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Total Users
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {overview?.total_users ?? 0}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Students, Instructors &amp; Admins
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Quizzes &amp; Bank
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {overview?.total_quizzes ?? 0}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            {overview?.total_questions ?? 0} questions in {overview?.total_categories ?? 0} categories
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Activity className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Avg Platform Score
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {(overview?.average_platform_score ?? 0).toFixed(1)}%
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Across {overview?.total_attempts ?? 0} completed attempts
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Integrity &amp; Audits
              </span>
              <p className="text-2xl font-extrabold text-rose-600 tracking-tight mt-1 tabular-nums">
                {overview?.flagged_attempts ?? 0}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Flagged attempts • {overview?.total_audit_logs ?? 0} audit logs
          </p>
        </div>
      </div>

      {/* Multi-Color Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="q-card p-6">
          <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
            Users by RBAC Role
          </h2>
          <p className="text-xs text-neutral-500 mb-4">
            Role distribution across platform accounts
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview?.users_by_role ?? []}
                  dataKey="count"
                  nameKey="role"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={4}
                >
                  {(overview?.users_by_role ?? []).map((entry, idx) => (
                    <Cell
                      key={entry.role}
                      fill={getRoleChartColor(entry.role, idx)}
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

        <div className="q-card p-6">
          <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
            Platform Resource Footprint
          </h2>
          <p className="text-xs text-neutral-500 mb-4">
            Entity counts across categories, quizzes, questions, and attempts
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={resourceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fill: '#525252', fontSize: 12 }} />
                <YAxis tick={{ fill: '#737373', fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Count" radius={[8, 8, 0, 0]}>
                  {resourceData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={EDTECH_PALETTE[idx % EDTECH_PALETTE.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="q-card p-5 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <FolderKanban className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-neutral-950">
              {overview?.published_quizzes ?? 0} / {overview?.total_quizzes ?? 0} Published
            </p>
            <p className="text-xs text-neutral-500">Active student-facing assessments</p>
          </div>
        </div>
        <div className="q-card p-5 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-neutral-950">
              {overview?.total_questions ?? 0} Validated MCQs
            </p>
            <p className="text-xs text-neutral-500">Stored in 3NF PostgreSQL bank</p>
          </div>
        </div>
        <div className="q-card p-5 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-neutral-950">
              {overview?.total_audit_logs ?? 0} Immutable Audit Events
            </p>
            <p className="text-xs text-neutral-500">Logins, proctoring &amp; role updates</p>
          </div>
        </div>
      </div>
        </>
      ) : (
        <div className="space-y-6">
          {/* ML Engine Summary Strip */}
          <div className="q-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-neutral-950">
                  {aiMetrics?.model_name ?? 'RandomForestClassifier (n=100)'}
                </h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Evaluated via stratified 80/20 split ({aiMetrics?.train_size ?? 384} train /{' '}
                  {aiMetrics?.test_size ?? 96} test samples across 4 psychometric features) •{' '}
                  <span className="font-semibold text-neutral-700">
                    {aiMetrics?.source === 'python-ml'
                      ? 'Python FastAPI ML Service Active'
                      : 'TypeScript Math Fallback Active'}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* 4 ML Classification KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="q-card p-6">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Target className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Accuracy
                  </span>
                  <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                    {((aiMetrics?.accuracy ?? 0) * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
              <p className="text-xs text-neutral-500 mt-3">
                Hold-out 20% test classification
              </p>
            </div>

            <div className="q-card p-6">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Precision
                  </span>
                  <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                    {((aiMetrics?.precision ?? 0) * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
              <p className="text-xs text-neutral-500 mt-3">
                Macro-averaged positive predictive value
              </p>
            </div>

            <div className="q-card p-6">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Recall
                  </span>
                  <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                    {((aiMetrics?.recall ?? 0) * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
              <p className="text-xs text-neutral-500 mt-3">
                Macro-averaged difficulty sensitivity
              </p>
            </div>

            <div className="q-card p-6">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Activity className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                    F1-Score
                  </span>
                  <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                    {((aiMetrics?.f1_score ?? 0) * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
              <p className="text-xs text-neutral-500 mt-3">
                Harmonic balance across EASY/MED/HARD
              </p>
            </div>
          </div>

          {/* Feature Importance Chart & 3x3 Confusion Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 q-card p-6">
              <h3 className="text-base font-extrabold tracking-tight text-neutral-950">
                Feature Importance
              </h3>
              <p className="text-xs text-neutral-500 mb-4">
                Relative split contribution of each psychometric feature (%)
              </p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={featureImportanceData}
                    margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="feature"
                      tick={{ fill: '#525252', fontSize: 11 }}
                    />
                    <YAxis
                      unit="%"
                      tick={{ fill: '#737373', fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(val: number) => [
                        `${val.toFixed(1)}%`,
                        'Importance',
                      ]}
                    />
                    <Bar
                      dataKey="importancePct"
                      name="Importance %"
                      radius={[8, 8, 0, 0]}
                    >
                      {featureImportanceData.map((entry, idx) => (
                        <Cell
                          key={entry.feature}
                          fill={EDTECH_PALETTE[idx % EDTECH_PALETTE.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 q-card p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-extrabold tracking-tight text-neutral-950">
                  3×3 Confusion Matrix
                </h3>
                <p className="text-xs text-neutral-500 mb-4">
                  Actual difficulty class (rows) vs Random Forest predicted class (columns)
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs border-separate border-spacing-2">
                  <thead>
                    <tr>
                      <th className="text-left text-[11px] font-bold uppercase tracking-wider text-neutral-400 px-2 py-1">
                        Actual \ Pred
                      </th>
                      {(aiMetrics?.labels ?? ['EASY', 'MEDIUM', 'HARD']).map(
                        (lbl) => (
                          <th
                            key={lbl}
                            className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 px-2 py-1"
                          >
                            {lbl}
                          </th>
                        ),
                      )}
                      <th className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 px-2 py-1">
                        Support
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(aiMetrics?.confusion_matrix ?? []).map((row, rIdx) => {
                      const rowLabel =
                        aiMetrics?.labels?.[rIdx] ?? `Class ${rIdx + 1}`;
                      const rowTotal = row.reduce((sum, v) => sum + v, 0);
                      return (
                        <tr key={rowLabel}>
                          <td className="text-left font-bold text-neutral-800 px-2 py-2 whitespace-nowrap">
                            {rowLabel}
                          </td>
                          {row.map((val, cIdx) => {
                            const isDiag = rIdx === cIdx;
                            return (
                              <td key={`${rIdx}-${cIdx}`}>
                                <div
                                  className={`py-3 px-2 rounded-xl border font-extrabold tabular-nums ${
                                    isDiag
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : val > 0
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-slate-50 text-neutral-400 border-slate-200'
                                  }`}
                                >
                                  {val}
                                </div>
                              </td>
                            );
                          })}
                          <td className="font-semibold text-neutral-500 tabular-nums px-2 py-2">
                            {rowTotal}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-neutral-500 mt-3">
                Diagonal cells highlight exact test-set matches; off-diagonal counts highlight boundary drift between adjacent tiers.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

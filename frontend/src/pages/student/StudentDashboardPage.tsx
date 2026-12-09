import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  Compass,
  FileText,
  History,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, extractErrorMessage } from '../../api/client';
import { CategoryIcon } from '../../components/CategoryIcon';
import { ProctoringReadinessModal } from '../../components/ProctoringReadinessModal';
import { AttemptStatusBadge, ModeBadge } from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { requestExamFullscreen } from '../../hooks/useProctoring';
import { AiRecommendation, StudentAnalytics } from '../../types';
import { getSoftAvatarClass, getUserInitials } from '../../utils/avatar';
import { EDTECH_PALETTE } from '../../utils/charts';
import { formatDeadline, isDeadlinePassed } from '../../utils/deadline';

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<StudentAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartType, setChartType] = useState<'bar' | 'radar'>('radar');
  const [proctoredRec, setProctoredRec] = useState<AiRecommendation | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    api
      .get<StudentAnalytics>('/attempts/analytics/student')
      .then((res) => {
        if (active) setAnalytics(res.data);
      })
      .catch((err) => {
        showToast('error', 'Failed to load analytics', extractErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-3xl bg-neutral-200/70" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-neutral-200/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-2xl bg-neutral-200/70" />
          <div className="h-80 rounded-2xl bg-neutral-200/70" />
        </div>
      </div>
    );
  }

  const kpis = analytics?.kpis ?? {
    total_attempts: 0,
    passed_count: 0,
    pass_rate: 0,
    average_score: 0,
    best_score: 0,
    total_violations: 0,
  };

  const masteryData = (analytics?.category_mastery ?? []).map((c) => ({
    subject:
      c.category_name.length > 16
        ? c.category_name.replace('Development', 'Dev').replace('Structures', 'Struct')
        : c.category_name,
    fullName: c.category_name,
    accuracy: c.accuracy_percentage ?? 0,
    target: 75,
  }));

  const initials = getUserInitials(user?.full_name);

  return (
    <div className="space-y-6">
      {/* Calm Accent-Tinted Hero Banner */}
      <div className="q-hero-banner p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-white/75">
            Student Learning Workspace
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1.5">
            Ready, {user?.full_name}?
          </h1>
          <p className="text-sm text-white/85 mt-1.5 max-w-xl">
            Your brain is a muscle. Let&apos;s work it out. Track topic mastery and sharpen areas below 75%.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/student/explore"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-neutral-950 hover:bg-neutral-100 font-semibold text-xs sm:text-sm transition-colors shadow-xs"
            >
              <Compass className="h-4 w-4" style={{ color: 'var(--q-accent)' }} />
              <span>Explore Quizzes</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/student/history"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              <History className="h-4 w-4" />
              <span>Attempt History</span>
            </Link>
          </div>
        </div>

        <Link
          to="/student/settings"
          title="Open Profile & Settings"
          className={`h-16 w-16 sm:h-20 sm:w-20 rounded-full font-extrabold text-xl sm:text-2xl flex items-center justify-center shrink-0 hover:scale-105 transition-transform self-start sm:self-center shadow-md ${getSoftAvatarClass(user?.avatar_color)}`}
        >
          {initials}
        </Link>
      </div>

      {/* Bubbly KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Graded Exams
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {kpis.total_attempts}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            {kpis.passed_count} passed • Practice excluded
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Average Score
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {kpis.average_score.toFixed(1)}%
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Target mastery threshold: 75%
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
            Proctored exams only
          </p>
        </div>

        <div className="q-card p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Award className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Best Score
              </span>
              <p className="text-2xl font-extrabold text-neutral-950 tracking-tight mt-1 tabular-nums">
                {kpis.best_score.toFixed(1)}%
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-500 mt-3">
            Focus violations logged: {kpis.total_violations}
          </p>
        </div>
      </div>

      {/* Multi-Color Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Mastery Radar / Bar Chart */}
        <div className="q-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
                Category Mastery Profile
              </h2>
              <p className="text-xs text-neutral-500">
                Accuracy % across Proctored Exams (75% benchmark, Practice excluded)
              </p>
            </div>
            <div className="flex rounded-full bg-[#F3F4F3] p-1 text-xs font-semibold">
              <button
                onClick={() => setChartType('radar')}
                className={`px-3.5 py-1 rounded-full transition-all ${
                  chartType === 'radar'
                    ? 'q-accent-pill text-white shadow-xs'
                    : 'text-neutral-600'
                }`}
              >
                Radar
              </button>
              <button
                onClick={() => setChartType('bar')}
                className={`px-3.5 py-1 rounded-full transition-all ${
                  chartType === 'bar'
                    ? 'q-accent-pill text-white shadow-xs'
                    : 'text-neutral-600'
                }`}
              >
                Bar
              </button>
            </div>
          </div>

          <div className="h-72">
            {masteryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-neutral-400">
                Complete a quiz to unlock category mastery charts.
              </div>
            ) : chartType === 'radar' ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={masteryData}>
                  <defs>
                    <linearGradient id="masteryRadarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.12} />
                    </linearGradient>
                  </defs>
                  <PolarGrid stroke="#e5e5e5" />
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{ fill: '#525252', fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: '#737373', fontSize: 10 }}
                  />
                  <Radar
                    name="Accuracy %"
                    dataKey="accuracy"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    fill="url(#masteryRadarGrad)"
                    fillOpacity={1}
                  />
                  <Radar
                    name="75% Target"
                    dataKey="target"
                    stroke="#10B981"
                    fill="none"
                    strokeDasharray="4 4"
                  />
                  <Tooltip />
                  <Legend
                    verticalAlign="bottom"
                    height={24}
                    formatter={(value) => (
                      <span className="text-xs font-semibold text-neutral-700">
                        {value}
                      </span>
                    )}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={masteryData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="subject" tick={{ fill: '#525252', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#737373', fontSize: 11 }} />
                  <Tooltip />
                  <ReferenceLine y={75} stroke="#10B981" strokeDasharray="4 4" />
                  <Bar dataKey="accuracy" name="Accuracy %" radius={[6, 6, 0, 0]}>
                    {masteryData.map((entry, idx) => (
                      <Cell
                        key={entry.subject}
                        fill={EDTECH_PALETTE[idx % EDTECH_PALETTE.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Score Progression Trend Area Chart */}
        <div className="q-card p-6">
          <div className="mb-4">
            <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
              Score Progression Trend
            </h2>
            <p className="text-xs text-neutral-500">
              Chronological Proctored Exam scores (Practice quizzes excluded)
            </p>
          </div>
          <div className="h-72">
            {(analytics?.score_trend ?? []).length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-neutral-400">
                No completed proctored exams recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics?.score_trend ?? []}
                  margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
                >
                  <defs>
                    <linearGradient id="scoreTrendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fill: '#525252', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#737373', fontSize: 11 }} />
                  <Tooltip
                    formatter={(val: number) => [`${val.toFixed(1)}%`, 'Score']}
                    labelFormatter={(_label, payload) =>
                      payload?.[0]?.payload?.quiz_title ?? ''
                    }
                  />
                  <ReferenceLine
                    y={75}
                    stroke="#10B981"
                    strokeDasharray="4 4"
                    label={{ value: '75%', position: 'right', fill: '#10B981', fontSize: 10 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="percentage"
                    stroke="#3B82F6"
                    strokeWidth={2.5}
                    fill="url(#scoreTrendGrad)"
                    dot={{ r: 4, fill: '#3B82F6', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 6, fill: '#10B981' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* AI Adaptive Learning Coach Card */}
      <div className="q-card p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
                AI Adaptive Learning Coach
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Topic-level diagnostic mastery bars and personalized weak-question sprint targeting topics below 75%.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/student/quiz/adaptive')}
            className="q-accent-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold shadow-sm shrink-0 self-start md:self-auto"
          >
            <Sparkles className="h-4 w-4" />
            <span>Start AI Adaptive Quiz</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {(analytics?.weak_topic_insights ?? []).length === 0 ? (
          <div className="q-surface-soft p-4 text-xs text-neutral-500">
            Complete a proctored exam or click <strong>Start AI Adaptive Quiz</strong> for a diagnostic 5-question sprint.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {(analytics?.weak_topic_insights ?? []).map((topic) => {
              const badgeMeta =
                topic.status === 'CRITICAL'
                  ? {
                      label: 'Critical Focus',
                      pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
                      barClass: 'bg-rose-500',
                    }
                  : topic.status === 'NEEDS_PRACTICE'
                    ? {
                        label: 'Needs Practice',
                        pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
                        barClass: 'bg-amber-500',
                      }
                    : {
                        label: 'Mastered',
                        pillClass:
                          'bg-emerald-50 text-emerald-700 border-emerald-200',
                        barClass: 'bg-emerald-500',
                      };
              const widthPct =
                topic.accuracy !== null
                  ? Math.max(4, Math.min(100, topic.accuracy))
                  : 0;

              return (
                <div
                  key={topic.category_id}
                  className="q-surface-soft p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-neutral-950 truncate">
                      {topic.category_name}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${badgeMeta.pillClass}`}
                    >
                      {badgeMeta.label}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-semibold text-neutral-700">
                        {topic.accuracy !== null
                          ? `${topic.accuracy.toFixed(1)}% accuracy`
                          : 'No graded baseline yet'}
                      </span>
                      <span className="text-neutral-500">
                        {topic.attempts_count > 0
                          ? `${topic.attempts_count} Qs • ${topic.avg_time.toFixed(0)}s avg`
                          : 'Target 75%'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-neutral-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${badgeMeta.barClass}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-[11px] text-neutral-600 leading-relaxed">
                    {topic.recommendation_reason}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* AI Recommended Practice Quizzes Panel */}
      <div className="q-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
                AI Recommended Practice Quizzes
              </h2>
              <p className="text-xs text-neutral-500">
                Adaptive recommendations prioritizing categories where your mastery is below 75%
              </p>
            </div>
          </div>

          {(analytics?.weak_categories ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {analytics?.weak_categories.map((w) => (
                <span
                  key={w.category_id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                >
                  <Target className="h-3 w-3" />
                  {w.category_name}: {w.accuracy_percentage?.toFixed(0)}%
                </span>
              ))}
            </div>
          )}
        </div>

        {(analytics?.recommendations ?? []).length === 0 ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 text-sm text-emerald-800 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>
              Outstanding work! All attempted topics meet or exceed the 75% mastery threshold. Explore new assessments anytime.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {analytics?.recommendations.map((rec) => (
              <div
                key={rec.quiz_id}
                className="q-surface-soft hover:shadow-md transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-800 bg-white border border-black/[0.06] px-3 py-1 rounded-full">
                      <CategoryIcon className="h-3.5 w-3.5" />
                      {rec.category_name}
                    </span>
                    <ModeBadge mode={rec.mode} />
                  </div>
                  <h3 className="text-sm font-bold text-neutral-950">
                    {rec.title}
                  </h3>
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-1.5 mt-2.5 font-medium">
                    {rec.reason}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-black/[0.06] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs text-neutral-500 block">
                      {rec.total_questions} Qs • {rec.duration_minutes}m
                    </span>
                    {rec.deadline_at && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 mt-0.5">
                        <CalendarClock className="h-3 w-3 shrink-0 text-rose-600" />
                        Ends {formatDeadline(rec.deadline_at)}
                      </span>
                    )}
                  </div>
                  <button
                    disabled={isDeadlinePassed(rec.deadline_at)}
                    onClick={() => {
                      if (rec.mode === 'PROCTORED_EXAM') {
                        setProctoredRec(rec);
                      } else {
                        navigate(`/student/quiz/${rec.quiz_id}`);
                      }
                    }}
                    className="q-accent-btn inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold shadow-xs disabled:opacity-50"
                  >
                    <span>Start Practice</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Attempts Table */}
      <div className="q-card overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-neutral-950">
              Recent Attempts
            </h2>
            <p className="text-xs text-neutral-500">
              Includes Practice runs for review (Practice results do not affect overall stats)
            </p>
          </div>
          <Link
            to="/student/history"
            className="text-xs font-semibold hover:underline shrink-0"
            style={{ color: 'var(--q-accent-text)' }}
          >
            View all history →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
              <tr>
                <th className="px-5 py-3">Assessment</th>
                <th className="px-4 py-3 whitespace-nowrap">Mode</th>
                <th className="px-4 py-3 whitespace-nowrap">Score</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {(analytics?.recent_attempts ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-neutral-500">
                    You have not completed any quizzes yet.
                  </td>
                </tr>
              ) : (
                analytics?.recent_attempts.slice(0, 5).map((attempt) => (
                  <tr
                    key={attempt.attempt_id}
                    onClick={() =>
                      navigate(`/student/results/${attempt.attempt_id}`)
                    }
                    className="group cursor-pointer hover:bg-neutral-50 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-semibold text-neutral-950 group-hover:underline max-w-xs truncate">
                      {attempt.quiz?.title ?? 'Quiz'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <ModeBadge mode={attempt.quiz?.mode ?? 'PRACTICE'} />
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-neutral-950 whitespace-nowrap tabular-nums">
                      {attempt.is_result_released === false ||
                      attempt.status === 'FLAGGED_FOR_INSTRUCTOR' ||
                      attempt.status === 'ESCALATED_TO_ADMIN' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                          Result Withheld
                        </span>
                      ) : (
                        <>
                          {(attempt.percentage ?? 0).toFixed(1)}%{' '}
                          <span className="text-xs font-normal text-neutral-500">
                            ({attempt.score ?? 0}/{attempt.total_marks})
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <AttemptStatusBadge status={attempt.status} />
                    </td>
                    <td
                      className="px-5 py-3.5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Link
                        to={`/student/results/${attempt.attempt_id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-neutral-100 text-neutral-900 border border-neutral-200 text-xs font-semibold whitespace-nowrap transition-colors"
                      >
                        {attempt.is_result_released === false
                          ? 'Review Status'
                          : 'Review & PDF'}
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProctoringReadinessModal
        open={Boolean(proctoredRec)}
        title={proctoredRec?.title ?? ''}
        durationMinutes={proctoredRec?.duration_minutes}
        totalQuestions={proctoredRec?.total_questions}
        passingScore={proctoredRec?.passing_score}
        deadlineAt={proctoredRec?.deadline_at}
        onCancel={() => setProctoredRec(null)}
        onConfirm={() => {
          if (!proctoredRec) return;
          const id = proctoredRec.quiz_id;
          setProctoredRec(null);
          void requestExamFullscreen();
          navigate(`/student/quiz/${id}`, {
            state: { proctoringConfirmed: true },
          });
        }}
      />
    </div>
  );
};

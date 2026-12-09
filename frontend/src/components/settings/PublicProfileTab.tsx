import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  FileText,
  FolderKanban,
  Lock,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  AvatarColor,
  PaginatedResponse,
  Question,
  Quiz,
  StudentAnalytics,
  User,
} from '../../types';
import {
  AVATAR_SWATCHES,
  getSoftAvatarClass,
  getUserInitials,
} from '../../utils/avatar';
import { CategoryIcon } from '../CategoryIcon';
import { RoleBadge } from '../StatusBadge';

const TIME_ZONES = [
  'GMT+5 - Islamabad / Karachi',
  'GMT+0 - UTC / London',
  'GMT-5 - New York (EST)',
  'GMT-8 - San Francisco (PST)',
  'GMT+1 - Berlin / Paris (CET)',
  'GMT+4 - Dubai (GST)',
  'GMT+7 - Jakarta / Bangkok',
  'GMT+8 - Singapore / Kuala Lumpur',
];

interface InstructorStats {
  totalQuizzes: number;
  totalQuestions: number;
  totalAttempts: number;
  avgScore: number;
}

interface AdminStats {
  totalUsers: number;
  totalCategories: number;
  publishedQuizzes: number;
  flaggedAttempts: number;
  totalAuditLogs: number;
}

export const PublicProfileTab: React.FC = () => {
  const { user, updateUser, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const savedAvatarColor = (user?.avatar_color as AvatarColor) || 'indigo';
  const savedTimeZone =
    user?.preferences?.timeZone ?? 'GMT+5 - Islamabad / Karachi';

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [department, setDepartment] = useState(user?.department ?? '');
  const [timeZone, setTimeZone] = useState(savedTimeZone);
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(savedAvatarColor);
  const [saving, setSaving] = useState(false);

  const [statsLoading, setStatsLoading] = useState(true);
  const [studentStats, setStudentStats] = useState<StudentAnalytics | null>(null);
  const [instructorStats, setInstructorStats] = useState<InstructorStats | null>(
    null,
  );
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    setFullName(user?.full_name ?? '');
    setDepartment(user?.department ?? '');
    setTimeZone(user?.preferences?.timeZone ?? 'GMT+5 - Islamabad / Karachi');
    setBio(user?.bio ?? '');
    setAvatarColor((user?.avatar_color as AvatarColor) || 'indigo');
  }, [
    user?.full_name,
    user?.department,
    user?.bio,
    user?.avatar_color,
    user?.preferences?.timeZone,
  ]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setStatsLoading(true);

    const loadRoleStats = async () => {
      try {
        if (user.role === 'STUDENT') {
          const { data } = await api.get<StudentAnalytics>(
            '/attempts/analytics/student',
          );
          if (active) setStudentStats(data);
        } else if (user.role === 'INSTRUCTOR') {
          const [qRes, bankRes, analyticsRes] = await Promise.all([
            api.get<PaginatedResponse<Quiz>>('/quizzes/manage', {
              params: { limit: 1 },
            }),
            api.get<PaginatedResponse<Question>>('/questions', {
              params: { onlyMine: 'true', limit: 1 },
            }),
            api.get<{
              kpis: { total_attempts: number; average_score: number };
            }>('/attempts/analytics/instructor'),
          ]);
          if (active) {
            setInstructorStats({
              totalQuizzes: qRes.data.total,
              totalQuestions: bankRes.data.total,
              totalAttempts: analyticsRes.data.kpis.total_attempts,
              avgScore: analyticsRes.data.kpis.average_score,
            });
          }
        } else if (user.role === 'ADMIN') {
          const { data } = await api.get<{
            total_users: number;
            total_categories: number;
            published_quizzes: number;
            flagged_attempts: number;
            total_audit_logs: number;
          }>('/admin/overview');
          if (active) {
            setAdminStats({
              totalUsers: data.total_users,
              totalCategories: data.total_categories,
              publishedQuizzes: data.published_quizzes,
              flaggedAttempts: data.flagged_attempts,
              totalAuditLogs: data.total_audit_logs,
            });
          }
        }
      } catch {
        // Keep stats calm if secondary request fails
      } finally {
        if (active) setStatsLoading(false);
      }
    };

    void loadRoleStats();
    return () => {
      active = false;
    };
  }, [user?.user_id, user?.role]);

  if (!user) return null;

  const liveSoftClass = getSoftAvatarClass(avatarColor);
  const liveInitials = getUserInitials(fullName || user.full_name);

  const hasChanges =
    fullName.trim() !== user.full_name ||
    (department.trim() || '') !== (user.department ?? '') ||
    (bio.trim() || '') !== (user.bio ?? '') ||
    timeZone !== savedTimeZone ||
    avatarColor !== (user.avatar_color || 'indigo');

  const handleDiscard = () => {
    setFullName(user.full_name);
    setDepartment(user.department ?? '');
    setTimeZone(savedTimeZone);
    setBio(user.bio ?? '');
    setAvatarColor((user.avatar_color as AvatarColor) || 'indigo');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('warning', 'Name Required', 'Please enter your full name.');
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.patch<User>('/auth/profile', {
        full_name: fullName.trim(),
        department: department.trim() || null,
        bio: bio.trim() || null,
        avatar_color: avatarColor,
        preferences: {
          timeZone,
        },
      });
      updateUser(data);
      void refreshProfile();
      showToast(
        'success',
        'Profile Updated',
        'Your profile changes have been saved.',
      );
    } catch (err) {
      showToast('error', 'Update Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Main Bubbly Profile Card — Matches Reference Layout */}
      <div className="q-card p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`h-14 w-14 rounded-full flex items-center justify-center font-bold text-base shrink-0 transition-colors ${liveSoftClass}`}
            >
              {liveInitials}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-neutral-950">Profile</h2>
              <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                This is how students and instructors see you across Quizora.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-center">
            {AVATAR_SWATCHES.map((swatch) => {
              const selected = avatarColor === swatch.id;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => setAvatarColor(swatch.id)}
                  title={`${swatch.label} badge`}
                  aria-label={`Select ${swatch.label} avatar tint`}
                  className={`h-6 w-6 rounded-full flex items-center justify-center transition-transform ${
                    swatch.swatchClass
                  } ${
                    selected
                      ? 'ring-2 ring-offset-2 ring-neutral-900 scale-110'
                      : 'opacity-70 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  {selected && <Check className="h-3 w-3 text-white stroke-[2.5]" />}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-full-name"
                className="block text-xs font-medium text-neutral-500 mb-1.5"
              >
                Full name
              </label>
              <input
                id="profile-full-name"
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="q-input w-full px-4 py-3 text-sm font-medium"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-neutral-500 mb-1.5">
                Email
              </span>
              <div className="q-surface-soft px-4 py-3 text-sm font-medium text-neutral-700 flex items-center justify-between gap-2">
                <span className="truncate">{user.email}</span>
                <Lock className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-department"
                className="flex items-center justify-between text-xs font-medium text-neutral-500 mb-1.5"
              >
                <span>
                  {user.role === 'STUDENT'
                    ? 'Roll No / Track'
                    : 'Role / Department'}
                </span>
                <RoleBadge role={user.role} />
              </label>
              <input
                id="profile-department"
                type="text"
                maxLength={120}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder={
                  user.role === 'STUDENT'
                    ? 'e.g. CS-2026-042'
                    : user.role === 'INSTRUCTOR'
                      ? 'e.g. Computer Science Faculty'
                      : 'e.g. Platform Lead'
                }
                className="q-input w-full px-4 py-3 text-sm font-medium"
              />
            </div>

            <div>
              <label
                htmlFor="profile-timezone"
                className="block text-xs font-medium text-neutral-500 mb-1.5"
              >
                Time zone
              </label>
              <select
                id="profile-timezone"
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                className="q-input w-full px-4 py-3 text-sm font-medium"
              >
                {TIME_ZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="profile-bio"
                className="block text-xs font-medium text-neutral-500"
              >
                Bio
              </label>
              <span className="text-[11px] text-neutral-400 tabular-nums">
                {bio.length}/600
              </span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={600}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your academic focus, interests, or teaching background..."
              className="q-input w-full px-4 py-3 text-sm font-medium resize-y"
            />
          </div>

          {user.role === 'INSTRUCTOR' && (
            <div className="q-surface-soft p-4">
              <p className="text-xs font-semibold text-neutral-600 mb-2">
                Admin-Allotted Courses ({user.assignedCategories?.length ?? 0}/2)
              </p>
              {(user.assignedCategories?.length ?? 0) === 0 ? (
                <p className="text-xs text-amber-700 font-medium">
                  No courses allotted yet. Ask an Administrator to allot courses.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {user.assignedCategories?.map((cat) => (
                    <span
                      key={cat.category_id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-black/[0.06] text-xs font-semibold text-neutral-900"
                    >
                      <CategoryIcon icon={cat.icon} className="h-3.5 w-3.5" />
                      <span>{cat.name}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={!hasChanges || saving}
              onClick={handleDiscard}
              className="px-5 py-2.5 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-45 text-neutral-800 text-sm font-semibold transition-colors"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={saving || !hasChanges}
              className="q-accent-btn px-6 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-45"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>

      {/* Role-Specific Snapshot Card */}
      <div className="q-card p-6 sm:p-7">
        <div className="flex items-center gap-3 pb-4">
          <div
            className="h-10 w-10 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--q-accent-soft)',
              color: 'var(--q-accent-text)',
            }}
          >
            {user.role === 'STUDENT' ? (
              <Award className="h-5 w-5" />
            ) : user.role === 'INSTRUCTOR' ? (
              <BookOpen className="h-5 w-5" />
            ) : (
              <ShieldAlert className="h-5 w-5" />
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-neutral-950">
              {user.role === 'STUDENT'
                ? 'Quiz & Mastery Snapshot'
                : user.role === 'INSTRUCTOR'
                  ? 'Teaching & Authoring Summary'
                  : 'Platform Governance Snapshot'}
            </h3>
            <p className="text-xs text-neutral-500">
              {user.role === 'STUDENT'
                ? 'Live performance overview across completed assessments'
                : user.role === 'INSTRUCTOR'
                  ? 'Your authored content and student reach'
                  : 'Real-time platform metrics under your supervision'}
            </p>
          </div>
        </div>

        {statsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-2xl bg-neutral-100" />
            ))}
          </div>
        ) : user.role === 'STUDENT' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="q-surface-soft p-4">
                <p className="text-[11px] font-semibold uppercase text-neutral-500">
                  Total Attempts
                </p>
                <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                  {studentStats?.kpis.total_attempts ?? 0}
                </p>
              </div>
              <div className="q-surface-soft p-4">
                <p className="text-[11px] font-semibold uppercase text-neutral-500">
                  Average Score
                </p>
                <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                  {(studentStats?.kpis.average_score ?? 0).toFixed(1)}%
                </p>
              </div>
              <div className="q-surface-soft p-4">
                <p className="text-[11px] font-semibold uppercase text-neutral-500">
                  Pass Rate
                </p>
                <p className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                  {(studentStats?.kpis.pass_rate ?? 0).toFixed(1)}%
                </p>
              </div>
              <div className="q-surface-soft p-4">
                <p className="text-[11px] font-semibold uppercase text-neutral-500">
                  Best Score
                </p>
                <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                  {(studentStats?.kpis.best_score ?? 0).toFixed(1)}%
                </p>
              </div>
            </div>

            {studentStats && studentStats.category_mastery.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {studentStats.category_mastery
                  .filter((c) => c.accuracy_percentage !== null)
                  .slice(0, 4)
                  .map((c) => (
                    <span
                      key={c.category_id}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                        c.is_weak
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      {c.category_name}: {c.accuracy_percentage?.toFixed(0)}%
                    </span>
                  ))}
              </div>
            )}
          </div>
        ) : user.role === 'INSTRUCTOR' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500 flex items-center gap-1">
                <FolderKanban className="h-3 w-3" /> Courses
              </p>
              <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {user.assignedCategories?.length ?? 0}/2
              </p>
            </div>
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500 flex items-center gap-1">
                <FileText className="h-3 w-3" /> Quizzes
              </p>
              <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {instructorStats?.totalQuizzes ?? 0}
              </p>
            </div>
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500 flex items-center gap-1">
                <BookOpen className="h-3 w-3" /> Questions
              </p>
              <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {instructorStats?.totalQuestions ?? 0}
              </p>
            </div>
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500 flex items-center gap-1">
                <Users className="h-3 w-3" /> Submissions
              </p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                {instructorStats?.totalAttempts ?? 0}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500">
                Registered Users
              </p>
              <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {adminStats?.totalUsers ?? 0}
              </p>
            </div>
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500">
                Categories
              </p>
              <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {adminStats?.totalCategories ?? 0}
              </p>
            </div>
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500">
                Published Quizzes
              </p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                {adminStats?.publishedQuizzes ?? 0}
              </p>
            </div>
            <div className="q-surface-soft p-4">
              <p className="text-[11px] font-semibold uppercase text-neutral-500">
                Audit Logs
              </p>
              <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                {adminStats?.totalAuditLogs ?? 0}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

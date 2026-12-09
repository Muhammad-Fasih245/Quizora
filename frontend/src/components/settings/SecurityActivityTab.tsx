import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Check,
  Database,
  KeyRound,
  MonitorCheck,
  RefreshCw,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { AuditLog, QuizAttempt } from '../../types';
import { PasswordInput } from '../PasswordInput';
import { RoleBadge } from '../StatusBadge';

interface StrengthEvaluation {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
  checks: {
    length: boolean;
    mixedCase: boolean;
    number: boolean;
    symbol: boolean;
  };
}

function evaluatePasswordStrength(password: string): StrengthEvaluation {
  const checks = {
    length: password.length >= 8,
    mixedCase: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const passed = Object.values(checks).filter(Boolean).length;

  if (!password) {
    return {
      score: 0,
      label: 'Enter a password',
      barClass: 'bg-neutral-200',
      textClass: 'text-neutral-400',
      checks,
    };
  }
  if (password.length < 6 || passed <= 1) {
    return {
      score: 1,
      label: 'Weak',
      barClass: 'bg-rose-500',
      textClass: 'text-rose-600',
      checks,
    };
  }
  if (passed === 2) {
    return {
      score: 2,
      label: 'Fair',
      barClass: 'bg-amber-500',
      textClass: 'text-amber-600',
      checks,
    };
  }
  if (passed === 3) {
    return {
      score: 3,
      label: 'Good',
      barClass: 'bg-blue-500',
      textClass: 'text-blue-700',
      checks,
    };
  }
  return {
    score: 4,
    label: 'Strong',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-600',
    checks,
  };
}

export const SecurityActivityTab: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [activity, setActivity] = useState<AuditLog[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  const [attemptCount, setAttemptCount] = useState<number | null>(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const strength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword],
  );

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    try {
      const { data } = await api.get<AuditLog[]>('/auth/my-activity');
      setActivity(data);
    } catch {
      setActivity([]);
    } finally {
      setActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  useEffect(() => {
    if (user?.role !== 'STUDENT') return;
    api
      .get<QuizAttempt[]>('/attempts/my')
      .then((res) => setAttemptCount(res.data.length))
      .catch(() => setAttemptCount(null));
  }, [user?.role]);

  if (!user) return null;

  const hasPasswordInput =
    currentPassword.length > 0 ||
    newPassword.length > 0 ||
    confirmPassword.length > 0;

  const handleDiscardPassword = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast(
        'warning',
        'Password Too Short',
        'New password must be at least 6 characters long.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast(
        'warning',
        'Passwords Do Not Match',
        'New password and confirmation do not match.',
      );
      return;
    }

    setSavingPassword(true);
    try {
      await api.patch('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast(
        'success',
        'Password Updated',
        'Your password was changed and logged to your security audit history.',
      );
      void loadActivity();
    } catch (err) {
      showToast('error', 'Password Change Failed', extractErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAllData = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      const { data } = await api.delete<{
        deleted: boolean;
        deleted_attempts: number;
      }>('/auth/account');
      setConfirmModalOpen(false);
      logout();
      showToast(
        'success',
        'Student Data Permanently Deleted',
        `Removed your account and ${data.deleted_attempts} quiz attempt(s).`,
      );
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleting(false);
      showToast('error', 'Deletion Failed', extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      {user.role === 'INSTRUCTOR' ? (
        <div className="q-card p-6 sm:p-7">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-[#D6E4FA] text-[#1E3A8A] flex items-center justify-center shrink-0">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-neutral-950">
                Admin-Managed Password Policy
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 mt-1 leading-relaxed max-w-2xl">
                Instructor account passwords are managed centrally through the Admin
                portal. If you need to change or reset your password, please contact an
                Administrator to update it from{' '}
                <strong className="text-neutral-900">Users &amp; Roles</strong>.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Change Password Card (Student & Admin) */
        <div className="q-card p-6 sm:p-7">
        <div className="flex items-center gap-3.5 pb-5">
          <div className="h-11 w-11 rounded-full bg-[#F5CEB8] text-[#4B2410] flex items-center justify-center shrink-0">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-950">
              Password &amp; Security
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Verify your current password and choose a strong replacement.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1.5">
              Current password
            </label>
            <PasswordInput
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1.5">
                New password
              </label>
              <PasswordInput
                required
                minLength={6}
                maxLength={72}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1.5">
                Confirm new password
              </label>
              <PasswordInput
                required
                minLength={6}
                maxLength={72}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
              {confirmPassword.length > 0 && (
                <p
                  className={`mt-1.5 text-[11px] font-semibold ${
                    newPassword === confirmPassword
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                >
                  {newPassword === confirmPassword
                    ? 'Passwords match'
                    : 'Passwords do not match'}
                </p>
              )}
            </div>
          </div>

          {/* Live Password Strength Meter */}
          <div className="q-surface-soft p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-600">
                Password strength
              </span>
              <span className={`font-bold ${strength.textClass}`}>
                {strength.label}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition-colors ${
                    strength.score >= step ? strength.barClass : 'bg-neutral-200'
                  }`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-0.5 text-[11px]">
              {[
                { key: 'length', label: '8+ chars', ok: strength.checks.length },
                {
                  key: 'mixed',
                  label: 'Upper & lower case',
                  ok: strength.checks.mixedCase,
                },
                { key: 'num', label: 'Number', ok: strength.checks.number },
                { key: 'sym', label: 'Symbol', ok: strength.checks.symbol },
              ].map((rule) => (
                <span
                  key={rule.key}
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium ${
                    rule.ok
                      ? 'bg-[#C8EBD2] text-[#14532D]'
                      : 'bg-white text-neutral-500 border border-black/[0.05]'
                  }`}
                >
                  <Check className="h-3 w-3" />
                  {rule.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              disabled={!hasPasswordInput || savingPassword}
              onClick={handleDiscardPassword}
              className="px-5 py-2.5 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-45 text-neutral-800 text-sm font-semibold transition-colors"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={savingPassword}
              className="q-accent-btn px-6 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50"
            >
              {savingPassword ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </div>
      )}

      {/* Active Session & Recent Activity Card */}
      <div className="q-card p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-full bg-[#C8EBD2] text-[#14532D] flex items-center justify-center shrink-0">
              <MonitorCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-neutral-950">
                Session &amp; Recent Activity
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                Per-tab isolated authentication and your latest 5 security events
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadActivity()}
            disabled={activityLoading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 transition-colors"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${activityLoading ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Active Tab Session Pill */}
        <div className="q-notif-bubble p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-full bg-emerald-500 ring-4 ring-emerald-200/70 shrink-0" />
            <div>
              <p className="text-xs font-bold text-neutral-950">
                Current browser tab session active
              </p>
              <p className="text-xs text-neutral-600 mt-0.5">
                Signed in as <strong>{user.email}</strong> via tab-scoped{' '}
                <code className="font-mono">sessionStorage</code>
              </p>
            </div>
          </div>
          <RoleBadge role={user.role} />
        </div>

        {/* Recent 5 Audit Events — Bubbly Pills */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500 mb-3 flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5" />
            <span>Last 5 security events</span>
          </h3>

          {activityLoading ? (
            <div className="space-y-2.5 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-2xl bg-neutral-100" />
              ))}
            </div>
          ) : activity.length === 0 ? (
            <div className="q-surface-soft p-6 text-center text-xs text-neutral-500">
              No recent activity logged yet for your account.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activity.map((item) => {
                const detail = item.attempt?.quiz?.title
                  ? `Quiz: ${item.attempt.quiz.title}`
                  : item.metadata?.target_email
                    ? `Target account: ${String(item.metadata.target_email)}`
                    : item.action_type === 'PASSWORD_UPDATED'
                      ? 'Self-service password updated'
                      : item.action_type === 'LOGIN'
                        ? item.metadata?.event === 'REGISTER_AND_LOGIN'
                          ? 'Registered and started initial session'
                          : 'Authenticated session sign-in'
                        : 'Verified account activity';

                const pillStyle = [
                  'TAB_SWITCH',
                  'WINDOW_BLUR',
                  'FULLSCREEN_EXIT',
                ].includes(item.action_type)
                  ? 'bg-[#FAD1D4] text-[#881337]'
                  : item.action_type === 'PASSWORD_UPDATED'
                    ? 'bg-[#F5CEB8] text-[#4B2410]'
                    : item.action_type === 'QUIZ_SUBMITTED'
                      ? 'bg-[#C8EBD2] text-[#14532D]'
                      : item.action_type === 'ROLE_UPDATED'
                        ? 'bg-[#E5D5F8] text-[#4C1D95]'
                        : 'bg-[#D6E4FA] text-[#1E3A8A]';

                return (
                  <div
                    key={item.log_id}
                    className="q-surface-soft px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${pillStyle}`}
                      >
                        {item.action_type}
                      </span>
                      <span className="text-xs font-medium text-neutral-700 truncate">
                        {detail}
                      </span>
                    </div>
                    <span className="text-[11px] text-neutral-500 whitespace-nowrap tabular-nums">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Student-only Data Summary & Permanent Deletion */}
      {user.role === 'STUDENT' && (
        <>
          <div className="q-card p-6 sm:p-7">
            <div className="flex items-center gap-3.5 pb-4">
              <div className="h-11 w-11 rounded-full bg-[#D6E4FA] text-[#1E3A8A] flex items-center justify-center shrink-0">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-neutral-950">
                  Stored Learning &amp; Proctoring Data
                </h2>
                <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                  Summary of records tied to your student profile in Quizora
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="q-surface-soft p-4">
                <p className="font-semibold text-neutral-500 uppercase text-[11px]">
                  Quiz Attempts
                </p>
                <p className="text-xl font-extrabold text-neutral-950 mt-1 tabular-nums">
                  {attemptCount !== null ? attemptCount : '—'}
                </p>
                <p className="text-neutral-500 mt-0.5">Scores, status &amp; timestamps</p>
              </div>
              <div className="q-surface-soft p-4">
                <p className="font-semibold text-neutral-500 uppercase text-[11px]">
                  Answer Telemetry
                </p>
                <p className="text-xl font-extrabold text-neutral-950 mt-1">
                  Included
                </p>
                <p className="text-neutral-500 mt-0.5">Selections &amp; time per item</p>
              </div>
              <div className="q-surface-soft p-4">
                <p className="font-semibold text-neutral-500 uppercase text-[11px]">
                  Audit &amp; Focus Logs
                </p>
                <p className="text-xl font-extrabold text-neutral-950 mt-1">
                  Included
                </p>
                <p className="text-neutral-500 mt-0.5">Logins &amp; proctoring events</p>
              </div>
            </div>
          </div>

          <div className="rounded-[24px] bg-rose-50/70 border border-rose-200 p-6 sm:p-7 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-full bg-[#FAD1D4] text-[#881337] flex items-center justify-center shrink-0">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-rose-950">
                    Delete Student Account &amp; All Data
                  </h2>
                  <p className="text-xs text-rose-800/90 mt-1 leading-relaxed max-w-xl">
                    Permanently erase your student account along with every taken quiz,
                    scorecard, recorded answer, analytics history, and proctoring audit
                    log. This action cannot be undone.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setConfirmText('');
                  setConfirmModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm shrink-0 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete my data</span>
              </button>
            </div>
          </div>

          {confirmModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-[26px] max-w-md w-full p-6 shadow-2xl border border-rose-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="h-11 w-11 rounded-full bg-[#FAD1D4] text-[#881337] flex items-center justify-center">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <button
                    onClick={() => setConfirmModalOpen(false)}
                    className="h-8 w-8 rounded-full flex items-center justify-center text-neutral-400 hover:bg-neutral-100"
                    aria-label="Close confirmation"
                  >
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>

                <h3 className="text-lg font-bold text-neutral-950">
                  Permanently Delete All Student Data?
                </h3>
                <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
                  This will immediately delete{' '}
                  <strong className="text-neutral-950">{user.email}</strong>, all{' '}
                  <strong className="text-neutral-950">
                    {attemptCount ?? 'stored'} quiz attempt(s)
                  </strong>
                  , submitted answers, performance trends, and proctoring logs from Quizora.
                </p>

                <div className="mt-4">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Type <span className="font-mono text-rose-600">DELETE</span> to
                    confirm permanent deletion:
                  </label>
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="q-input w-full px-4 py-2.5 text-sm font-mono"
                  />
                </div>

                <div className="mt-6 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmModalOpen(false)}
                    className="px-5 py-2 rounded-full border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      deleting || confirmText.trim().toUpperCase() !== 'DELETE'
                    }
                    onClick={() => void handleDeleteAllData()}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white text-xs font-semibold"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {deleting ? 'Deleting...' : 'Permanently delete'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

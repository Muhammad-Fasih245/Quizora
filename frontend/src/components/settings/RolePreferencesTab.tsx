import React, { useEffect, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { QuizMode, User, UserPreferences } from '../../types';
import { ToggleSwitch } from './ToggleSwitch';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export const RolePreferencesTab: React.FC = () => {
  const { user, updateUser, refreshProfile } = useAuth();
  const { showToast } = useToast();

  // Student fields
  const [enableQuizShortcuts, setEnableQuizShortcuts] = useState(true);
  const [warnOnUnansweredSubmit, setWarnOnUnansweredSubmit] = useState(true);
  const [enableOneMinuteAlert, setEnableOneMinuteAlert] = useState(true);
  const [defaultExplorerMode, setDefaultExplorerMode] = useState<
    'ALL' | QuizMode
  >('ALL');

  // Instructor fields
  const [defaultQuizMode, setDefaultQuizMode] = useState<QuizMode>('PRACTICE');
  const [defaultDurationMinutes, setDefaultDurationMinutes] = useState(15);
  const [defaultPassingScore, setDefaultPassingScore] = useState(60);
  const [showAiDriftBadges, setShowAiDriftBadges] = useState(true);
  const [showProctoringAlerts, setShowProctoringAlerts] = useState(true);

  // Admin fields
  const [maxCoursesPerInstructor, setMaxCoursesPerInstructor] = useState(2);
  const [proctoringAutoFlagThreshold, setProctoringAutoFlagThreshold] =
    useState(3);
  const [exportingUsers, setExportingUsers] = useState(false);
  const [exportingLogs, setExportingLogs] = useState(false);

  const [saving, setSaving] = useState(false);

  const resetFromUser = () => {
    const prefs = user?.preferences ?? {};
    setEnableQuizShortcuts(prefs.enableQuizShortcuts ?? true);
    setWarnOnUnansweredSubmit(prefs.warnOnUnansweredSubmit ?? true);
    setEnableOneMinuteAlert(prefs.enableOneMinuteAlert ?? true);
    setDefaultExplorerMode(prefs.defaultExplorerMode ?? 'ALL');

    setDefaultQuizMode(prefs.defaultQuizMode ?? 'PRACTICE');
    setDefaultDurationMinutes(prefs.defaultDurationMinutes ?? 15);
    setDefaultPassingScore(prefs.defaultPassingScore ?? 60);
    setShowAiDriftBadges(prefs.showAiDriftBadges ?? true);
    setShowProctoringAlerts(prefs.showProctoringAlerts ?? true);

    setMaxCoursesPerInstructor(prefs.maxCoursesPerInstructor ?? 2);
    setProctoringAutoFlagThreshold(prefs.proctoringAutoFlagThreshold ?? 3);
  };

  useEffect(() => {
    resetFromUser();
  }, [user?.preferences]);

  if (!user) return null;

  const savePreferences = async (nextPrefs: UserPreferences, title: string) => {
    setSaving(true);
    try {
      const { data } = await api.patch<User>('/auth/profile', {
        preferences: nextPrefs,
      });
      updateUser(data);
      void refreshProfile();
      showToast('success', title, 'Your preferences have been saved.');
    } catch (err) {
      showToast('error', 'Save Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePreferences(
      {
        enableQuizShortcuts,
        warnOnUnansweredSubmit,
        enableOneMinuteAlert,
        defaultExplorerMode,
      },
      'Student Preferences Saved',
    );
  };

  const handleSaveInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    const clampedDuration = Math.min(
      180,
      Math.max(5, Math.round(Number(defaultDurationMinutes) || 15)),
    );
    const clampedPass = Math.min(
      100,
      Math.max(10, Math.round(Number(defaultPassingScore) || 60)),
    );

    await savePreferences(
      {
        defaultQuizMode,
        defaultDurationMinutes: clampedDuration,
        defaultPassingScore: clampedPass,
        showAiDriftBadges,
        showProctoringAlerts,
      },
      'Instructor Defaults Saved',
    );
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePreferences(
      {
        maxCoursesPerInstructor,
        proctoringAutoFlagThreshold,
        adminPolicyUpdatedAt: Date.now(),
      },
      'Admin Governance Saved',
    );
  };

  const handleExportCsv = async (kind: 'users' | 'audit-logs') => {
    const setBusy =
      kind === 'users' ? setExportingUsers : setExportingLogs;
    setBusy(true);
    try {
      const endpoint =
        kind === 'users' ? '/admin/export/users' : '/admin/export/audit-logs';
      const { data } = await api.get<Blob>(endpoint, { responseType: 'blob' });
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename =
        kind === 'users'
          ? `quizora-users-${dateStr}.csv`
          : `quizora-audit-logs-${dateStr}.csv`;
      triggerBlobDownload(data, filename);
      showToast('success', 'CSV Downloaded', `Exported ${filename}.`);
    } catch (err) {
      showToast('error', 'Export Failed', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (user.role === 'STUDENT') {
    return (
      <form onSubmit={handleSaveStudent} className="q-card p-6 sm:p-7 space-y-6">
        <div className="flex items-center gap-3.5">
          <div
            className="h-11 w-11 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--q-accent-soft)',
              color: 'var(--q-accent-text)',
            }}
          >
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-950">
              Student Exam &amp; Explorer Defaults
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Customize live quiz runner ergonomics and default Quiz Explorer filters
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="q-surface-soft p-4">
            <ToggleSwitch
              id="pref-student-shortcuts"
              checked={enableQuizShortcuts}
              onChange={setEnableQuizShortcuts}
              label="Quiz Keyboard Shortcuts (1–4 & Arrows)"
              description="Press keys 1–4 to pick options A–D and Left/Right arrows to move between questions inside the Quiz Runner."
            />
          </div>
          <div className="q-surface-soft p-4">
            <ToggleSwitch
              id="pref-student-unanswered"
              checked={warnOnUnansweredSubmit}
              onChange={setWarnOnUnansweredSubmit}
              label="Unanswered Question Submit Warning"
              description="Highlight a reminder warning in the submit modal if any questions remain unanswered."
            />
          </div>
          <div className="q-surface-soft p-4">
            <ToggleSwitch
              id="pref-student-1min-alert"
              checked={enableOneMinuteAlert}
              onChange={setEnableOneMinuteAlert}
              label="1-Minute Timer Alert"
              description="Display a high-visibility warning alert when your remaining quiz timer reaches 60 seconds."
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-neutral-500 mb-2.5">
            Default Quiz Explorer filter
          </span>
          <div className="flex flex-wrap gap-2.5">
            {(
              [
                { value: 'ALL', label: 'All Assessments' },
                { value: 'PRACTICE', label: 'Practice Only' },
                { value: 'PROCTORED_EXAM', label: 'Proctored Exams' },
              ] as const
            ).map((opt) => {
              const active = defaultExplorerMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDefaultExplorerMode(opt.value)}
                  className={`rounded-full px-4 py-2 text-xs font-medium transition-all ${
                    active
                      ? 'q-accent-choice-active font-semibold'
                      : 'bg-[#F3F4F3] border-2 border-transparent text-neutral-700 hover:bg-[#EAECEB]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={resetFromUser}
            className="px-5 py-2.5 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold transition-colors"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={saving}
            className="q-accent-btn px-6 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    );
  }

  if (user.role === 'INSTRUCTOR') {
    return (
      <form
        onSubmit={handleSaveInstructor}
        className="q-card p-6 sm:p-7 space-y-6"
      >
        <div className="flex items-center gap-3.5">
          <div
            className="h-11 w-11 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--q-accent-soft)',
              color: 'var(--q-accent-text)',
            }}
          >
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-950">
              Instructor Authoring &amp; Telemetry Defaults
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Pre-fill new quiz defaults in the Quiz Builder and configure Analytics alerts
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="pref-inst-mode"
              className="block text-xs font-medium text-neutral-500 mb-1.5"
            >
              Default quiz mode
            </label>
            <select
              id="pref-inst-mode"
              value={defaultQuizMode}
              onChange={(e) => setDefaultQuizMode(e.target.value as QuizMode)}
              className="q-input w-full px-4 py-3 text-sm font-medium"
            >
              <option value="PRACTICE">Practice Quiz</option>
              <option value="PROCTORED_EXAM">Proctored Exam</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-inst-duration"
              className="block text-xs font-medium text-neutral-500 mb-1.5"
            >
              Default duration (mins)
            </label>
            <input
              id="pref-inst-duration"
              type="number"
              min={5}
              max={180}
              value={defaultDurationMinutes}
              onChange={(e) =>
                setDefaultDurationMinutes(Number(e.target.value))
              }
              className="q-input w-full px-4 py-3 text-sm font-medium"
            />
          </div>

          <div>
            <label
              htmlFor="pref-inst-passing"
              className="block text-xs font-medium text-neutral-500 mb-1.5"
            >
              Default passing score (%)
            </label>
            <input
              id="pref-inst-passing"
              type="number"
              min={10}
              max={100}
              value={defaultPassingScore}
              onChange={(e) => setDefaultPassingScore(Number(e.target.value))}
              className="q-input w-full px-4 py-3 text-sm font-medium"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="q-surface-soft p-4">
            <ToggleSwitch
              id="pref-inst-drift"
              checked={showAiDriftBadges}
              onChange={setShowAiDriftBadges}
              label="AI Difficulty Drift Badges"
              description="Highlight empirical AI difficulty drift indicators in Analytics & Integrity Hub tables."
            />
          </div>
          <div className="q-surface-soft p-4">
            <ToggleSwitch
              id="pref-inst-proctoring"
              checked={showProctoringAlerts}
              onChange={setShowProctoringAlerts}
              label="Proctoring Violation Alerts"
              description="Emphasize flagged attempt metrics and real-time integrity alert callouts in your Instructor Hub."
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={resetFromUser}
            className="px-5 py-2.5 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold transition-colors"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={saving}
            className="q-accent-btn px-6 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      {/* Governance Rules */}
      <form onSubmit={handleSaveAdmin} className="q-card p-6 sm:p-7 space-y-6">
        <div className="flex items-center gap-3.5">
          <div
            className="h-11 w-11 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--q-accent-soft)',
              color: 'var(--q-accent-text)',
            }}
          >
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-950">
              Platform Governance &amp; Integrity Thresholds
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Configure course allotment caps and proctored exam auto-flag limits
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="q-surface-soft p-5 space-y-3">
            <div>
              <p className="text-sm font-bold text-neutral-950">
                Max courses per instructor
              </p>
              <p className="text-xs text-neutral-500 mt-0.5">
                Enforced in User &amp; Role Management course allotment modals
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((val) => {
                const active = maxCoursesPerInstructor === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setMaxCoursesPerInstructor(val)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'q-accent-choice-active'
                        : 'bg-white border-2 border-transparent text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {val} {val === 1 ? 'Course' : 'Courses'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="q-surface-soft p-5 space-y-3">
            <div>
              <p className="text-sm font-bold text-neutral-950">
                Proctoring auto-flag threshold
              </p>
              <p className="text-xs text-neutral-500 mt-0.5">
                Violations required before auto-flagging a proctored exam
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[2, 3, 4, 5].map((val) => {
                const active = proctoringAutoFlagThreshold === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setProctoringAutoFlagThreshold(val)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {val} Strikes
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={resetFromUser}
            className="px-5 py-2.5 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold transition-colors"
          >
            Discard
          </button>
          <button
            type="submit"
            disabled={saving}
            className="q-accent-btn px-6 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>

      {/* One-Click CSV Exports */}
      <div className="q-card p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-full bg-[#C8EBD2] text-[#14532D] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-950">
              One-Click Platform Data Exports
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Download structured CSV snapshots for compliance audits and offline reporting
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={exportingUsers}
            onClick={() => void handleExportCsv('users')}
            className="q-accent-btn inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>
              {exportingUsers ? 'Generating Users CSV...' : 'Export users CSV'}
            </span>
          </button>

          <button
            type="button"
            disabled={exportingLogs}
            onClick={() => void handleExportCsv('audit-logs')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-50 text-neutral-800 text-xs font-semibold transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>
              {exportingLogs
                ? 'Generating Audit Logs CSV...'
                : 'Export audit logs CSV'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

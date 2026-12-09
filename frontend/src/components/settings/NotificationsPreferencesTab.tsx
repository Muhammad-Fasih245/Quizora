import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { api, extractErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { User } from '../../types';
import { ToggleSwitch } from './ToggleSwitch';

export const NotificationsPreferencesTab: React.FC = () => {
  const { user, updateUser, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const savedNewQuizzes = user?.preferences?.notifyNewQuizzes ?? true;
  const savedGraded = user?.preferences?.notifyGradedResults ?? true;
  const savedProctoring = user?.preferences?.notifyProctoringAlerts ?? true;
  const savedOneMinAlert = user?.preferences?.enableOneMinuteAlert ?? true;
  const savedDigest = user?.preferences?.notifyWeeklyDigest ?? true;

  const [notifyNewQuizzes, setNotifyNewQuizzes] = useState(savedNewQuizzes);
  const [notifyGradedResults, setNotifyGradedResults] = useState(savedGraded);
  const [notifyProctoringAlerts, setNotifyProctoringAlerts] =
    useState(savedProctoring);
  const [enableOneMinuteAlert, setEnableOneMinuteAlert] =
    useState(savedOneMinAlert);
  const [notifyWeeklyDigest, setNotifyWeeklyDigest] = useState(savedDigest);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNotifyNewQuizzes(savedNewQuizzes);
    setNotifyGradedResults(savedGraded);
    setNotifyProctoringAlerts(savedProctoring);
    setEnableOneMinuteAlert(savedOneMinAlert);
    setNotifyWeeklyDigest(savedDigest);
  }, [
    savedNewQuizzes,
    savedGraded,
    savedProctoring,
    savedOneMinAlert,
    savedDigest,
  ]);

  if (!user) return null;

  const hasChanges =
    notifyNewQuizzes !== savedNewQuizzes ||
    notifyGradedResults !== savedGraded ||
    notifyProctoringAlerts !== savedProctoring ||
    enableOneMinuteAlert !== savedOneMinAlert ||
    notifyWeeklyDigest !== savedDigest;

  const handleDiscard = () => {
    setNotifyNewQuizzes(savedNewQuizzes);
    setNotifyGradedResults(savedGraded);
    setNotifyProctoringAlerts(savedProctoring);
    setEnableOneMinuteAlert(savedOneMinAlert);
    setNotifyWeeklyDigest(savedDigest);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch<User>('/auth/profile', {
        preferences: {
          notifyNewQuizzes,
          notifyGradedResults,
          notifyProctoringAlerts,
          enableOneMinuteAlert,
          notifyWeeklyDigest,
        },
      });
      updateUser(data);
      void refreshProfile();
      showToast(
        'success',
        'Notifications Updated',
        'Your notification preferences have been saved.',
      );
    } catch (err) {
      showToast('error', 'Save Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="q-card p-6 sm:p-7 space-y-6">
      <div className="flex items-center gap-3.5">
        <div
          className="h-11 w-11 rounded-full flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'var(--q-accent-soft)',
            color: 'var(--q-accent-text)',
          }}
        >
          <Bell className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-neutral-950">Notifications</h2>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Choose which assessment and integrity updates appear in your bell feed.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="q-surface-soft p-4">
          <ToggleSwitch
            id="notif-new-quizzes"
            checked={notifyNewQuizzes}
            onChange={setNotifyNewQuizzes}
            label="New Quizzes & Assessments"
            description="Show notifications when new practice quizzes or proctored exams are published."
          />
        </div>

        <div className="q-surface-soft p-4">
          <ToggleSwitch
            id="notif-graded"
            checked={notifyGradedResults}
            onChange={setNotifyGradedResults}
            label="Graded Results & Scorecards"
            description="Notify immediately when assessment scoring and pass/fail status are ready."
          />
        </div>

        {user.role === 'STUDENT' ? (
          <div className="q-surface-soft p-4">
            <ToggleSwitch
              id="notif-1min-warning"
              checked={enableOneMinuteAlert}
              onChange={setEnableOneMinuteAlert}
              label="1-Minute Live Exam Warning"
              description="Show a gentle timer alert when 60 seconds remain in an active quiz session."
            />
          </div>
        ) : (
          <div className="q-surface-soft p-4">
            <ToggleSwitch
              id="notif-proctoring"
              checked={notifyProctoringAlerts}
              onChange={setNotifyProctoringAlerts}
              label="Proctoring Integrity Alerts"
              description="Surface flagged student attempts and window-focus violation events in your feed."
            />
          </div>
        )}

        <div className="q-surface-soft p-4">
          <ToggleSwitch
            id="notif-digest"
            checked={notifyWeeklyDigest}
            onChange={setNotifyWeeklyDigest}
            label="Activity & Security Summary"
            description="Keep session sign-in and password change notices highlighted in your audit trail."
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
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
  );
};

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  EyeOff,
  FileCheck2,
  Keyboard,
  Lock,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';

interface QuizGuidelinesModalProps {
  open: boolean;
  onClose: () => void;
}

export const QuizGuidelinesModal: React.FC<QuizGuidelinesModalProps> = ({
  open,
  onClose,
}) => {
  const [strikeLimit, setStrikeLimit] = useState(3);

  useEffect(() => {
    let active = true;
    api
      .get<{ autoFlagThreshold: number }>('/proctoring/policy')
      .then((res) => {
        if (active && res.data.autoFlagThreshold) {
          setStrikeLimit(res.data.autoFlagThreshold);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-guidelines-title"
    >
      <div
        className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-10 w-10 rounded-2xl flex items-center justify-center text-white shrink-0"
              style={{
                background:
                  'linear-gradient(135deg, var(--q-accent), var(--q-accent-end))',
              }}
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Quizora Assessment Conduct
              </p>
              <h2
                id="quiz-guidelines-title"
                className="text-lg font-extrabold text-neutral-950 truncate"
              >
                Quiz &amp; Proctoring Guidelines
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close guidelines"
            className="h-9 w-9 rounded-full flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors shrink-0"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Clean Scrollable Rules Body */}
        <div className="overflow-y-auto py-4 space-y-3.5 pr-1 flex-1 min-h-0">
          {/* Auto-Flag Threshold Rule */}
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3">
            <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-4.5 w-4.5" />
            </div>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-bold text-rose-950">
                Automatic Flagging Limit ({strikeLimit} Violations)
              </h3>
              <p className="text-xs text-rose-900 leading-relaxed">
                Reaching <strong>{strikeLimit} proctoring violations</strong>{' '}
                during a Proctored Exam automatically flags your attempt. Your
                answers are still saved and graded, but your marks and PDF
                scorecard remain withheld until reviewed.
              </p>
            </div>
          </div>

          {/* 2x2 Clean Rules Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Proctoring Triggers */}
            <div className="q-surface-soft p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center shrink-0">
                  <EyeOff className="h-3.5 w-3.5" />
                </span>
                <h4 className="text-xs sm:text-sm font-bold text-neutral-950">
                  What Causes a Flag Warning
                </h4>
              </div>
              <ul className="space-y-2 text-xs text-neutral-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <Maximize2 className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Exiting Fullscreen:</strong> Proctored exams start
                    in fullscreen automatically. Pressing Esc or leaving
                    fullscreen records a strike.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Tab Switching:</strong> Opening another browser tab
                    or minimizing the exam logs a timestamped warning.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Losing Window Focus:</strong> Clicking another app,
                    notification, or external screen counts as a violation.
                  </span>
                </li>
              </ul>
            </div>

            {/* Withheld Result Review */}
            <div className="q-surface-soft p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                  <UserCheck className="h-3.5 w-3.5" />
                </span>
                <h4 className="text-xs sm:text-sm font-bold text-neutral-950">
                  Withheld Results &amp; Review Steps
                </h4>
              </div>
              <ul className="space-y-2 text-xs text-neutral-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <Lock className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Result Hold:</strong> Flagged attempts temporarily
                    hide your marks, pass/fail status, averages, and PDF
                    download.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Instructor Review:</strong> Your instructor inspects
                    the violation log and can either release your marks or
                    escalate the case to Admin.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Admin Decision:</strong> Escalated attempts receive
                    a final decision to either release marks or invalidate the
                    attempt for 0 marks.
                  </span>
                </li>
              </ul>
            </div>

            {/* Modes & Scoring */}
            <div className="q-surface-soft p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <BookOpen className="h-3.5 w-3.5" />
                </span>
                <h4 className="text-xs sm:text-sm font-bold text-neutral-950">
                  Practice vs. Proctored Exams
                </h4>
              </div>
              <ul className="space-y-2 text-xs text-neutral-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Practice Mode:</strong> Flexible self-study with no
                    fullscreen enforcement or proctoring flags, and scores do
                    not count against official Dashboard KPIs.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <FileCheck2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Proctored Exam:</strong> Formal timed assessment
                    included in official averages, passing rates, and PDF
                    scorecards.
                  </span>
                </li>
              </ul>
            </div>

            {/* Deadlines, Timers & Controls */}
            <div className="q-surface-soft p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center shrink-0">
                  <CalendarClock className="h-3.5 w-3.5" />
                </span>
                <h4 className="text-xs sm:text-sm font-bold text-neutral-950">
                  Deadlines, Timers &amp; Controls
                </h4>
              </div>
              <ul className="space-y-2 text-xs text-neutral-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <Clock className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Submission Deadlines &amp; Auto-Submit:</strong>{' '}
                    Quizzes lock after their deadline expires. When a running
                    timer hits 00:00, selected answers submit automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Keyboard className="h-3.5 w-3.5 text-neutral-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Keyboard Shortcuts:</strong> Use keys 1–4 to pick an
                    option and Left/Right arrow keys to switch questions
                    (toggleable in Settings).
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-neutral-500">
            Keep background apps and notifications muted before starting any
            Proctored Exam.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="q-accent-btn px-5 py-2 text-xs font-semibold shrink-0"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  EyeOff,
  HelpCircle,
  Maximize2,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api/client';
import { formatDeadline } from '../utils/deadline';

interface ProctoringReadinessModalProps {
  open: boolean;
  title: string;
  durationMinutes?: number;
  totalQuestions?: number;
  passingScore?: number;
  deadlineAt?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ProctoringReadinessModal: React.FC<
  ProctoringReadinessModalProps
> = ({
  open,
  title,
  durationMinutes,
  totalQuestions,
  passingScore,
  deadlineAt,
  onCancel,
  onConfirm,
}) => {
  const [violationThreshold, setViolationThreshold] = useState(3);

  useEffect(() => {
    if (!open) return;
    let active = true;
    api
      .get<{ autoFlagThreshold: number }>('/proctoring/policy')
      .then((res) => {
        if (active && res.data.autoFlagThreshold) {
          setViolationThreshold(res.data.autoFlagThreshold);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-12 w-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-rose-600">
              Proctored Readiness Check
            </span>
            <h3 className="text-lg font-bold text-slate-900">
              {title}
            </h3>
          </div>
        </div>

        {(durationMinutes !== undefined ||
          totalQuestions !== undefined ||
          passingScore !== undefined) && (
          <div className="grid grid-cols-3 gap-2 mb-4">
            {totalQuestions !== undefined && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-center">
                <p className="text-[11px] font-medium text-slate-500 flex items-center justify-center gap-1">
                  <HelpCircle className="h-3 w-3" /> Questions
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {totalQuestions}
                </p>
              </div>
            )}
            {durationMinutes !== undefined && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-center">
                <p className="text-[11px] font-medium text-slate-500 flex items-center justify-center gap-1">
                  <Clock className="h-3 w-3" /> Duration
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {durationMinutes} min
                </p>
              </div>
            )}
            {passingScore !== undefined && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-center">
                <p className="text-[11px] font-medium text-slate-500">
                  Passing Score
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {passingScore}%
                </p>
              </div>
            )}
          </div>
        )}

        {deadlineAt && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-700 flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-rose-600" />
            <span>Submission closes at {formatDeadline(deadlineAt)}</span>
          </div>
        )}

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-sm text-slate-700">
          <div className="flex items-start gap-2.5">
            <EyeOff className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
            <p>
              <strong>Tab-Switch &amp; Focus Monitoring:</strong> Switching browser
              tabs, minimizing, or clicking outside the assessment window is
              logged automatically with timestamps.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <Maximize2 className="h-4 w-4 text-neutral-900 mt-0.5 shrink-0" />
            <p>
              <strong>Auto-Fullscreen Enforced:</strong> This exam opens automatically in
              fullscreen mode. Exiting fullscreen or switching tabs records an
              integrity warning.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
            <p>
              <strong>Warning Limit ({violationThreshold} Strikes):</strong> Reaching{' '}
              <strong>{violationThreshold} integrity violations</strong> automatically flags your
              attempt for instructor review.
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500 mt-3">
          Your countdown timer starts only after clicking{' '}
          <strong className="text-slate-700">Start Proctored Exam</strong>.
        </p>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm"
          >
            I Understand — Start Exam
          </button>
        </div>
      </div>
    </div>
  );
};

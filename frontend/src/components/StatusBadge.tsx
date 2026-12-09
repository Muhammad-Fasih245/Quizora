import React from 'react';
import { AttemptStatus, Difficulty, QuizMode, UserRole } from '../types';

export const DifficultyBadge: React.FC<{ difficulty: Difficulty | string }> = ({
  difficulty,
}) => {
  const styles: Record<string, string> = {
    EASY: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200/80',
    HARD: 'bg-rose-50 text-rose-700 border-rose-200/80',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${styles[difficulty] ?? 'bg-neutral-100 text-neutral-700 border-neutral-200'}`}
    >
      {difficulty}
    </span>
  );
};

export const ModeBadge: React.FC<{ mode: QuizMode | string }> = ({ mode }) => {
  if (mode === 'PROCTORED_EXAM') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0"
        style={{
          backgroundColor: 'var(--q-accent-soft)',
          color: 'var(--q-accent-text)',
          borderColor: 'transparent',
        }}
      >
        Proctored Exam
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 border border-black/[0.06] whitespace-nowrap shrink-0">
      Practice
    </span>
  );
};

export const AttemptStatusBadge: React.FC<{ status: AttemptStatus | string }> = ({
  status,
}) => {
  const styles: Record<string, string> = {
    SUBMITTED: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    AUTO_SUBMITTED: 'bg-amber-50 text-amber-700 border-amber-200/80',
    FLAGGED: 'bg-rose-50 text-rose-700 border-rose-200/80',
    FLAGGED_FOR_INSTRUCTOR: 'bg-amber-50 text-amber-800 border-amber-300/80',
    ESCALATED_TO_ADMIN: 'bg-rose-50 text-rose-700 border-rose-200/80',
    RELEASED: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    INVALIDATED: 'bg-rose-100 text-rose-800 border-rose-300/80',
    IN_PROGRESS: 'text-white border-transparent',
  };
  const labels: Record<string, string> = {
    SUBMITTED: 'Submitted',
    AUTO_SUBMITTED: 'Auto-Submitted',
    FLAGGED: 'Flagged',
    FLAGGED_FOR_INSTRUCTOR: 'Under Review',
    ESCALATED_TO_ADMIN: 'Escalated',
    RELEASED: 'Released',
    INVALIDATED: 'Invalidated',
    IN_PROGRESS: 'In Progress',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${styles[status] ?? 'bg-neutral-100 text-neutral-700 border-neutral-200'}`}
      style={
        status === 'IN_PROGRESS'
          ? { backgroundColor: 'var(--q-accent)' }
          : undefined
      }
    >
      {labels[status] ?? status}
    </span>
  );
};

export const RoleBadge: React.FC<{ role: UserRole | string }> = ({ role }) => {
  if (role === 'ADMIN') {
    return (
      <span
        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border border-transparent whitespace-nowrap shrink-0 text-white"
        style={{ backgroundColor: 'var(--q-accent)' }}
      >
        {role}
      </span>
    );
  }
  const styles: Record<string, string> = {
    INSTRUCTOR: 'bg-[#E8F2EC] text-[#14532D] border-transparent',
    STUDENT: 'bg-[#F3F4F3] text-neutral-700 border-black/[0.06]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${styles[role] ?? 'bg-neutral-100 text-neutral-700 border-neutral-200'}`}
    >
      {role}
    </span>
  );
};

export function isDeadlinePassed(deadlineAt?: string | null): boolean {
  if (!deadlineAt) return false;
  const ms = new Date(deadlineAt).getTime();
  return Number.isFinite(ms) && Date.now() > ms;
}

export function isClosingSoon(
  deadlineAt?: string | null,
  windowHours = 24,
): boolean {
  if (!deadlineAt) return false;
  const diff = new Date(deadlineAt).getTime() - Date.now();
  return diff > 0 && diff <= windowHours * 3600 * 1000;
}

export function formatDeadline(deadlineAt?: string | null): string {
  if (!deadlineAt) return 'No deadline';
  const date = new Date(deadlineAt);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTimeRemainingShort(deadlineAt?: string | null): string {
  if (!deadlineAt) return 'Open indefinitely';
  const diffMs = new Date(deadlineAt).getTime() - Date.now();
  if (!Number.isFinite(diffMs)) return 'Invalid deadline';
  if (diffMs <= 0) return 'Closed';

  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 60) {
    return `${Math.max(1, totalMinutes)}m left`;
  }
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 48) {
    const mins = totalMinutes % 60;
    return mins > 0 ? `${totalHours}h ${mins}m left` : `${totalHours}h left`;
  }
  const days = Math.floor(totalHours / 24);
  return `${days}d left`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a Date or ISO timestamp into `YYYY-MM-DDTHH:mm` in the browser's
 * local timezone for `<input type="datetime-local" />`.
 */
export function toDateTimeLocalInput(value?: string | Date | null): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Converts a `<input type="datetime-local" />` string into an ISO-8601 UTC
 * timestamp string for backend API persistence, or `null` if blank.
 */
export function fromDateTimeLocalInput(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/**
 * Generates a future `datetime-local` value N days ahead (default end-of-day 23:59)
 * or N hours ahead when `hours` is provided.
 */
export function getPresetDateTimeLocal(options: {
  days?: number;
  hours?: number;
}): string {
  const target = new Date();
  if (options.hours !== undefined) {
    target.setTime(target.getTime() + options.hours * 3600 * 1000);
    return toDateTimeLocalInput(target);
  }
  const days = options.days ?? 1;
  target.setDate(target.getDate() + days);
  target.setHours(23, 59, 0, 0);
  return toDateTimeLocalInput(target);
}

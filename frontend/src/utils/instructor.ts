const EXISTING_TITLE_REGEX =
  /^(prof\.?|professor|dr\.?|sir|madam|mr\.?|ms\.?|mrs\.?|miss)\b/i;

/**
 * Ensures instructor display names include an academic designation prefix
 * (`Prof. `) unless the name already begins with a recognized title.
 */
export function formatInstructorName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  if (!trimmed) return 'Prof. Instructor';
  if (EXISTING_TITLE_REGEX.test(trimmed)) {
    return trimmed;
  }
  return `Prof. ${trimmed}`;
}

export const EDTECH_PALETTE = [
  '#3B82F6', // Blue
  '#8B5CF6', // Violet
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#F43F5E', // Rose
  '#06B6D4', // Cyan
] as const;

export const RBAC_ROLE_COLORS: Record<string, string> = {
  STUDENT: '#3B82F6',
  INSTRUCTOR: '#10B981',
  ADMIN: '#F59E0B',
};

export function getRoleChartColor(role: string, index: number): string {
  return (
    RBAC_ROLE_COLORS[role.toUpperCase()] ??
    EDTECH_PALETTE[index % EDTECH_PALETTE.length]
  );
}

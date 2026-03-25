const USER_COLORS: readonly string[] = [
  "var(--color-user-1)",
  "var(--color-user-2)",
  "var(--color-user-3)",
  "var(--color-user-4)",
  "var(--color-user-5)",
  "var(--color-user-6)",
  "var(--color-user-7)",
  "var(--color-user-8)",
];

export function getUserColor(index: number): string {
  return USER_COLORS[index % USER_COLORS.length]!;
}

export function getUserColorVar(index: number): string {
  return `var(--color-user-${(index % 8) + 1})`;
}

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

const USER_COLORS_HEX: readonly string[] = [
  "#2563eb",
  "#d97706",
  "#16a34a",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#be185d",
  "#065f46",
];

export function getUserColor(index: number): string {
  return USER_COLORS[index % USER_COLORS.length]!;
}

export function getUserColorHex(index: number): string {
  return USER_COLORS_HEX[index % USER_COLORS_HEX.length]!;
}

export function getUserColorVar(index: number): string {
  return `var(--color-user-${(index % 8) + 1})`;
}

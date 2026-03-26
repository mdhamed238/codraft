import { getUserColor } from "@/lib/userColors";

interface AvatarProps {
  name: string;
  online: boolean;
  role?: string;
  color?: string;
  colorIndex?: number;
  dimmed?: boolean;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export default function Avatar({
  name,
  online,
  role,
  color,
  colorIndex,
  dimmed,
}: AvatarProps) {
  const initials = getInitials(name);
  const bgColor =
    color ?? getUserColor(typeof colorIndex === "number" ? colorIndex : 0);

  return (
    <div
      className="relative inline-flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full text-xs font-medium text-white"
      style={{
        backgroundColor: dimmed ? "#9CA3AF" : bgColor,
        filter: dimmed ? "grayscale(1)" : undefined,
        opacity: dimmed ? 0.6 : 1,
      }}
      aria-label={role ? `${name} — ${role}` : name}
      title={name}
    >
      {initials}
      <span
        className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white ${online ? "bg-green-500" : "bg-gray-400"}`}
        aria-hidden="true"
      />
    </div>
  );
}

import { getUserColor } from "@/lib/userColors";

interface AvatarProps {
  name: string;
  colorIndex: number;
  online: boolean;
  role?: string;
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
  colorIndex,
  online,
  role,
}: AvatarProps) {
  const initials = getInitials(name);
  const bgColor = getUserColor(colorIndex);

  return (
    <div
      className="relative inline-flex w-8 h-8 rounded-full items-center justify-center text-xs font-medium text-white select-none shrink-0"
      style={{ backgroundColor: bgColor }}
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

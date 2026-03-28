import type { Role } from "@/types";
import type { PresenceUser } from "@/hooks/usePresence";

export default function PresenceBar({
  users,
}: {
  users: PresenceUser[];
  currentRole: Role;
}) {
  if (users.length === 0) return null;

  const MAX_NAMES = 2;
  const displayed = users.slice(0, MAX_NAMES);
  const overflow = users.length - MAX_NAMES;

  return (
    <div className="flex items-center gap-1.5 rounded-md border border-[#4a9eed] bg-[#2d2d4e] px-3 py-1">
      {displayed.map(({ clientId, user }) => (
        <span key={clientId} className="text-[13px] text-[#a5d8ff]">
          {user.name}
        </span>
      ))}
      {overflow > 0 && (
        <span className="text-[13px] text-[#a5d8ff]">{users.length}</span>
      )}
    </div>
  );
}

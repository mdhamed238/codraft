import { Avatar, Badge } from "@/components/ui";
import type { Role } from "@/types";
import type { PresenceUser } from "@/hooks/usePresence";

export default function PresenceBar({
  users,
  currentRole,
}: {
  users: PresenceUser[];
  currentRole: Role;
}) {
  const count = users.length;
  const showRoleBadges = currentRole === "owner";

  return (
    <div className="ml-auto flex items-center gap-3">
      <span className="text-xs text-gray-500">
        {count} présent{count > 1 ? "s" : ""}
      </span>

      <div className="flex items-center gap-2">
        {users.map(({ clientId, user, status }) => {
          const dimmed = status === "disconnected";
          return (
            <div
              key={clientId}
              className={`flex items-center gap-2 rounded-md px-1.5 py-1 ${dimmed ? "opacity-70" : ""}`}
              title={dimmed ? `${user.name} (déconnecté)` : user.name}
            >
              <Avatar
                name={user.name}
                color={user.color}
                online={!dimmed}
                dimmed={dimmed}
                role={user.role}
              />

              <div className="flex min-w-0 items-center gap-2">
                <span className="max-w-32 truncate text-sm text-gray-700">
                  {user.name}
                </span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: user.color }}
                  aria-hidden="true"
                />
                {showRoleBadges && <Badge role={user.role} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

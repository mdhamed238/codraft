import { useCallback, useEffect, useRef, useState } from "react";
import { Users } from "lucide-react";
import type { Role } from "@/types";
import type { PresenceUser } from "@/hooks/usePresence";
import { useClickOutside } from "@/hooks/useClickOutside";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";

export default function PresenceBar({
  users,
}: {
  users: PresenceUser[];
  currentRole: Role;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setIsOpen(false), []);
  useClickOutside(wrapperRef, close);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    if (isOpen) {
      document.addEventListener("keydown", onKeyDown);
      return () => document.removeEventListener("keydown", onKeyDown);
    }
  }, [isOpen]);

  if (users.length === 0) return null;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="flex cursor-pointer items-center gap-1.5 rounded-md border border-[#4a9eed] bg-[#2d2d4e] px-3 py-1 text-[13px] text-[#a5d8ff] hover:bg-[#3a3a5e]"
      >
        <Users size={16} />
        <span>{users.length}</span>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-gray-200 bg-white shadow-lg">
          <p className="border-b border-gray-100 px-4 py-2.5 text-[13px] font-semibold text-gray-700">
            Utilisateurs en ligne
          </p>
          <ul className="max-h-64 overflow-y-auto py-1">
            {users.map(({ clientId, user, status }) => (
              <li key={clientId} className="flex items-center gap-3 px-4 py-2">
                <Avatar
                  name={user.name}
                  online={status === "online"}
                  color={user.color}
                />
                <span className="flex-1 truncate text-[14px] text-gray-800">
                  {user.name}
                </span>
                <Badge role={user.role} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

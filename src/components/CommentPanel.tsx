import { Check, Trash2, MessageSquare } from "lucide-react";
import type { CommentObject, Role } from "@/types";

interface CommentPanelProps {
  comments: CommentObject[];
  currentUserUUID: string;
  isOwner: boolean;
  role: Role;
  onDelete: (id: string) => void;
  onToggleResolved: (id: string) => void;
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? "s" : ""}`;
}

export default function CommentPanel({
  comments,
  currentUserUUID,
  isOwner,
  role,
  onDelete,
  onToggleResolved,
}: CommentPanelProps) {
  if (comments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-6 text-gray-400">
        <MessageSquare size={24} />
        <p className="text-xs">Aucun commentaire</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 overflow-auto p-3">
      {comments.map((c) => {
        const canDelete = isOwner || c.authorUUID === currentUserUUID;
        const canResolve =
          role !== "viewer" || c.authorUUID === currentUserUUID;

        return (
          <div
            key={c.id}
            className={`rounded-lg border border-gray-200 p-3 text-sm ${
              c.isResolved ? "opacity-60" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gray-200 text-[10px] font-medium text-gray-600">
                  {c.authorName[0]?.toUpperCase()}
                </span>
                <span className="text-xs font-medium text-gray-800">
                  {c.authorName}
                </span>
                <span className="text-[10px] text-gray-400">
                  {timeAgo(c.createdAt)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {canResolve && (
                  <button
                    type="button"
                    onClick={() => onToggleResolved(c.id)}
                    className={`rounded p-0.5 hover:bg-gray-100 ${
                      c.isResolved ? "text-green-600" : "text-gray-400"
                    }`}
                    title={c.isResolved ? "Rouvrir" : "Résoudre"}
                  >
                    <Check size={14} />
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(c.id)}
                    className="rounded p-0.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                    title="Supprimer"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
            <p
              className={`mt-1.5 text-xs text-gray-700 ${
                c.isResolved ? "line-through" : ""
              }`}
            >
              {c.text}
            </p>
            <p className="mt-1 text-[10px] text-gray-400">
              L.{c.anchorStart}–{c.anchorEnd}
            </p>
          </div>
        );
      })}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import type { CommentObject, Role } from "@/types";
import { getUserColorHex } from "@/lib/userColors";

interface CommentPanelProps {
  comments: CommentObject[];
  currentUserUUID: string;
  isOwner: boolean;
  role: Role;
  onDelete: (id: string) => void;
  onToggleResolved: (id: string) => void;
  onClickComment?: (comment: CommentObject) => void;
  focusedCommentId?: string | null;
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "a l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? "s" : ""}`;
}

function hashUUID(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i++) {
    hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function CommentCard({
  c,
  canDelete,
  canResolve,
  isFocused,
  onDelete,
  onToggleResolved,
  onClick,
}: {
  c: CommentObject;
  canDelete: boolean;
  canResolve: boolean;
  isFocused: boolean;
  onDelete: (id: string) => void;
  onToggleResolved: (id: string) => void;
  onClick?: () => void;
}) {
  const authorColor = getUserColorHex(hashUUID(c.authorUUID));

  return (
    <div
      data-comment-id={c.id}
      className={`cursor-pointer rounded-lg border border-l-4 p-3 text-base transition-colors ${
        isFocused
          ? "border-amber-300 bg-amber-50"
          : "border-border hover:bg-gray-50"
      }`}
      style={{ borderLeftColor: authorColor }}
      onClick={onClick}
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-medium text-white"
          style={{ backgroundColor: authorColor }}
        >
          {c.authorName.slice(0, 2).toUpperCase()}
        </span>
        <span className="text-[13px] text-[#a0a0a0]">
          {c.authorName} · {timeAgo(c.createdAt)}
        </span>
      </div>
      {c.quotedText && (
        <div className="mt-2 line-clamp-3 rounded border-l-2 border-gray-300 bg-gray-50 px-3 py-1.5 text-[13px] italic text-gray-500">
          &ldquo;{c.quotedText}&rdquo;
        </div>
      )}
      <p
        className={`mt-1.5 text-base text-gray-900 ${
          c.isResolved ? "line-through" : ""
        }`}
      >
        {c.text}
      </p>
      <div className="mt-2 flex items-center justify-end gap-2">
        {canResolve && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleResolved(c.id);
            }}
            className="rounded-lg bg-[#F0FDF4] px-3 py-1 text-[13px] font-medium text-success hover:bg-green-100"
          >
            {c.isResolved ? "Rouvrir" : "Resoudre"}
          </button>
        )}
        {canDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(c.id);
            }}
            className="rounded-lg bg-[#FEE2E2] px-3 py-1 text-[13px] font-medium text-danger hover:bg-red-200"
          >
            Supprimer
          </button>
        )}
      </div>
    </div>
  );
}

export default function CommentPanel({
  comments,
  currentUserUUID,
  isOwner,
  role,
  onDelete,
  onToggleResolved,
  onClickComment,
  focusedCommentId,
}: CommentPanelProps) {
  const [resolvedOpen, setResolvedOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusedCommentId || !panelRef.current) return;
    const el = panelRef.current.querySelector(
      `[data-comment-id="${focusedCommentId}"]`,
    );
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focusedCommentId]);

  if (comments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-6 text-gray-400">
        <MessageSquare size={24} />
        <p className="text-sm">Aucun commentaire</p>
      </div>
    );
  }

  const active = comments.filter((c) => !c.isResolved);
  const resolved = comments.filter((c) => c.isResolved);

  return (
    <div ref={panelRef} className="flex flex-col gap-3 overflow-auto p-3">
      {active.map((c) => {
        const canDelete = isOwner || c.authorUUID === currentUserUUID;
        const canResolve =
          role !== "viewer" || c.authorUUID === currentUserUUID;
        return (
          <CommentCard
            key={c.id}
            c={c}
            canDelete={canDelete}
            canResolve={canResolve}
            isFocused={focusedCommentId === c.id}
            onDelete={onDelete}
            onToggleResolved={onToggleResolved}
            onClick={() => onClickComment?.(c)}
          />
        );
      })}

      {resolved.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setResolvedOpen((v) => !v)}
            className="mt-2 border-t border-border pt-2 text-left text-sm text-gray-400 hover:text-gray-600"
          >
            Resolus ({resolved.length})
          </button>
          {resolvedOpen &&
            resolved.map((c) => {
              const canDelete = isOwner || c.authorUUID === currentUserUUID;
              const canResolve =
                role !== "viewer" || c.authorUUID === currentUserUUID;
              return (
                <CommentCard
                  key={c.id}
                  c={c}
                  canDelete={canDelete}
                  canResolve={canResolve}
                  isFocused={focusedCommentId === c.id}
                  onDelete={onDelete}
                  onToggleResolved={onToggleResolved}
                  onClick={() => onClickComment?.(c)}
                />
              );
            })}
        </>
      )}
    </div>
  );
}

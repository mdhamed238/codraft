import { copyToClipboard } from "@/lib/clipboard";
import { generateUUID } from "@/lib/uuid";
import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { markdown } from "@codemirror/lang-markdown";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { closeBrackets } from "@codemirror/autocomplete";
import { yCollab } from "y-codemirror.next";
import { useYDoc } from "@/hooks/useYDoc";
import { useUser } from "@/hooks/useUser";
import { renderMarkdown, extractTitle } from "@/lib/markdown";
import { usePresence } from "@/hooks/usePresence";
import PresenceBar from "@/components/PresenceBar";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useComments } from "@/hooks/useComments";
import CommentPanel from "@/components/CommentPanel";
import { MessageSquare } from "lucide-react";
import { Button, Modal, Toast, Banner } from "@/components/ui";
import {
  getDocumentAccess,
  saveDocumentAccess,
  deleteDocumentAccess,
  type DocumentAccess,
} from "@/lib/userStore";
import {
  isDocumentDeleted,
  markDocumentDeleted,
  purgeLocalDocument,
} from "@/lib/yjs";

const DOCS_STORE_KEY = "codraft-docs";

interface StoredDoc {
  id: string;
  title: string;
  updatedAt: number;
  role: "owner" | "editor" | "viewer";
  isOwner?: boolean;
  participants?: string[];
}

function parsePeerTokenFromHash(): string | null {
  const rawHash = window.location.hash.replace(/^#/, "");
  if (!rawHash) return null;
  const params = new URLSearchParams(rawHash);
  const token = params.get("token");
  return token && token.trim() ? token : null;
}

function isOwnerDocument(roomId: string): boolean {
  try {
    const docsRaw = localStorage.getItem(DOCS_STORE_KEY);
    const docs = docsRaw
      ? (JSON.parse(docsRaw) as Array<Record<string, unknown>>)
      : [];
    const current = docs.find((d) => d.id === roomId);
    if (!current) return false;
    return current.isOwner === true || current.role === "owner";
  } catch {
    return false;
  }
}

function getStoredDocs(): StoredDoc[] {
  try {
    return JSON.parse(
      localStorage.getItem(DOCS_STORE_KEY) ?? "[]",
    ) as StoredDoc[];
  } catch {
    return [];
  }
}

function isKnownDoc(roomId: string): boolean {
  return getStoredDocs().some((d) => d.id === roomId);
}

function saveStoredDocs(docs: StoredDoc[]): void {
  localStorage.setItem(DOCS_STORE_KEY, JSON.stringify(docs));
}

function upsertSharedDoc(roomId: string, role: "editor" | "viewer"): void {
  const docs = getStoredDocs();
  const existing = docs.find((d) => d.id === roomId);
  const now = Date.now();

  if (existing) {
    const updated = docs.map((d) =>
      d.id === roomId
        ? {
            ...d,
            updatedAt: now,
            role,
            isOwner: false,
          }
        : d,
    );
    saveStoredDocs(updated);
    return;
  }

  saveStoredDocs([
    {
      id: roomId,
      title: `Document partagé (${roomId.slice(0, 8)})`,
      updatedAt: now,
      role,
      isOwner: false,
    },
    ...docs,
  ]);
}

export default function EditorPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [html, setHtml] = useState("");
  const [title, setTitle] = useState("CoDraft");
  const { user, isLoading } = useUser();
  const effectiveRoomId = roomId ?? "default";
  const isOwner = useMemo(
    () => isOwnerDocument(effectiveRoomId),
    [effectiveRoomId],
  );
  const peerToken = useMemo(() => parsePeerTokenFromHash(), []);
  const [savedPeerToken, setSavedPeerToken] = useState<string | null>(null);
  const [savedTokenLoaded, setSavedTokenLoaded] = useState(
    !!peerToken || isOwner,
  );
  const effectivePeerToken = peerToken ?? savedPeerToken;
  const [shareState, setShareState] = useState<DocumentAccess | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copyLoading, setCopyLoading] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletedByOwner, setDeletedByOwner] = useState(false);
  const isOnline = useNetworkStatus();
  const prevOnlineRef = useRef(true);

  const { ydoc, provider, isSynced, role, tokenStatus } = useYDoc(
    effectiveRoomId,
    {
      isOwner,
      userName: user?.username ?? "",
      userUUID: user?.uuid ?? "",
      accessToken: shareState?.accessToken ?? null,
      accessType: shareState?.accessType ?? "view",
      peerToken: effectivePeerToken,
    },
  );
  const presence = usePresence(provider);
  const { comments, addComment, deleteComment, toggleResolved } =
    useComments(ydoc);
  const [commentPanelOpen, setCommentPanelOpen] = useState(false);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [selection, setSelection] = useState<{
    from: number;
    to: number;
  } | null>(null);
  const [commentSelection, setCommentSelection] = useState<{
    from: number;
    to: number;
  } | null>(null);

  // Load saved peer token from IndexedDB for returning peers (no hash in URL)
  useEffect(() => {
    if (isOwner || peerToken) return;
    let cancelled = false;
    void getDocumentAccess(effectiveRoomId).then((saved) => {
      if (cancelled) return;
      if (saved) setSavedPeerToken(saved.accessToken);
      setSavedTokenLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isOwner, peerToken, effectiveRoomId]);

  // Add shared doc to dashboard only after successful token validation
  useEffect(() => {
    if (!effectiveRoomId || isOwner) return;
    if (tokenStatus !== "valid") return;
    if (role !== "editor" && role !== "viewer") return;
    upsertSharedDoc(effectiveRoomId, role);
  }, [effectiveRoomId, isOwner, role, tokenStatus]);

  // Persist peer token to IndexedDB for future rejoins
  useEffect(() => {
    if (isOwner || tokenStatus !== "valid" || !effectivePeerToken) return;
    void saveDocumentAccess(effectiveRoomId, {
      accessToken: effectivePeerToken,
      accessType: role === "editor" ? "edit" : "view",
    });
  }, [isOwner, tokenStatus, effectivePeerToken, effectiveRoomId, role]);

  // Show toast when connection is restored after being offline
  useEffect(() => {
    if (isOnline && !prevOnlineRef.current) {
      setToastMessage("Connexion rétablie — synchronisation en cours…");
    }
    prevOnlineRef.current = isOnline;
  }, [isOnline]);

  // Peers: detect deletion (initial state + live changes), show banner, then redirect
  useEffect(() => {
    if (isOwner || deletedByOwner) return;
    const meta = ydoc.getMap("meta");
    const onDeleted = () => {
      setDeletedByOwner(true);
      const docs = getStoredDocs().filter((d) => d.id !== effectiveRoomId);
      saveStoredDocs(docs);
      setTimeout(() => {
        void purgeLocalDocument(effectiveRoomId);
        void deleteDocumentAccess(effectiveRoomId);
        navigate("/");
      }, 3000);
    };
    // Check current state (runs again when isSynced flips to true after IndexedDB load)
    if (isDocumentDeleted(ydoc)) {
      onDeleted();
      return;
    }
    // Watch for live deletion by owner
    const handler = () => {
      if (isDocumentDeleted(ydoc)) onDeleted();
    };
    meta.observe(handler);
    return () => meta.unobserve(handler);
  }, [ydoc, isOwner, isSynced, navigate, effectiveRoomId, deletedByOwner]);

  function handleOwnerDelete() {
    setDeleteModalOpen(false);
    markDocumentDeleted(ydoc);
    const docs = getStoredDocs().filter((d) => d.id !== effectiveRoomId);
    saveStoredDocs(docs);
    setTimeout(() => {
      void purgeLocalDocument(effectiveRoomId);
      void deleteDocumentAccess(effectiveRoomId);
      navigate("/");
    }, 500);
  }

  useEffect(() => {
    if (!isOwner) return;
    let cancelled = false;
    void getDocumentAccess(effectiveRoomId).then((saved) => {
      if (cancelled) return;
      if (saved) {
        setShareState(saved);
        return;
      }
      const created: DocumentAccess = {
        accessToken: generateUUID(),
        accessType: "view",
      };
      setShareState(created);
      void saveDocumentAccess(effectiveRoomId, created);
    });
    return () => {
      cancelled = true;
    };
  }, [isOwner, effectiveRoomId]);

  const shareLink = useMemo(() => {
    if (!shareState) return "";
    return `${window.location.origin}${window.location.pathname}#room=${effectiveRoomId}&token=${shareState.accessToken}`;
  }, [effectiveRoomId, shareState]);

  // Persist H1 title back to localStorage so the dashboard card stays in sync
  useEffect(() => {
    if (!effectiveRoomId || title === "CoDraft") return;
    const docs = getStoredDocs();
    const idx = docs.findIndex((d) => d.id === effectiveRoomId);
    if (idx === -1) return;
    if (docs[idx].title === title) return;
    saveStoredDocs(
      docs.map((d, i) =>
        i === idx ? { ...d, title, updatedAt: Date.now() } : d,
      ),
    );
  }, [title, effectiveRoomId]);

  // Accumulate known participants in localStorage for the dashboard card
  useEffect(() => {
    if (!effectiveRoomId || presence.length === 0) return;
    const names = presence.map((p) => p.user.name);
    const docs = getStoredDocs();
    const idx = docs.findIndex((d) => d.id === effectiveRoomId);
    if (idx === -1) return;
    const existing = docs[idx].participants ?? [];
    const merged = Array.from(new Set([...existing, ...names]));
    if (
      merged.length === existing.length &&
      merged.every((n) => existing.includes(n))
    )
      return;
    saveStoredDocs(
      docs.map((d, i) => (i === idx ? { ...d, participants: merged } : d)),
    );
  }, [presence, effectiveRoomId]);

  useEffect(() => {
    const ytext = ydoc.getText("content");

    const update = () => {
      const content = ytext.toString();
      setHtml(renderMarkdown(content));
      setTitle(extractTitle(content));
    };

    ytext.observe(update);
    update();

    return () => {
      ytext.unobserve(update);
    };
  }, [ydoc]);

  // Update browser tab title
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = "CoDraft";
    };
  }, [title]);

  // Suppress cursor broadcast for viewers
  useEffect(() => {
    if (role !== "viewer" || !provider) return;
    const aw = provider.awareness;
    const suppressCursor = () => {
      if (aw.getLocalState()?.cursor != null) {
        aw.setLocalStateField("cursor", null);
      }
    };
    suppressCursor();
    aw.on("change", suppressCursor);
    return () => aw.off("change", suppressCursor);
  }, [role, provider]);

  // Create CodeMirror editor
  useEffect(() => {
    if (!editorRef.current || !provider || isLoading) return;
    const ytext = ydoc.getText("content");
    const isReadonly = role === "viewer";

    const view = new EditorView({
      parent: editorRef.current,
      extensions: [
        basicSetup,
        markdown(),
        keymap.of([indentWithTab]),
        closeBrackets(),
        EditorState.languageData.of(() => [
          {
            closeBrackets: {
              brackets: ["(", "[", "{", "'", '"', "*", "_"],
            },
          },
        ]),
        yCollab(ytext, provider.awareness),
        EditorView.editable.of(!isReadonly),
        EditorView.updateListener.of((update) => {
          if (update.selectionSet) {
            const sel = update.state.selection.main;
            if (sel.from !== sel.to) {
              setSelection({ from: sel.from, to: sel.to });
            } else {
              setSelection(null);
            }
          }
        }),
        EditorView.theme({
          "&": { height: "100%" },
          ".cm-scroller": { overflow: "auto" },
          ".cm-content": {
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: "14px",
            padding: "16px",
          },
          ".cm-gutters": {
            backgroundColor: "transparent",
            borderRight: "none",
          },
        }),
      ],
    });

    viewRef.current = view;
    return () => {
      view.destroy();
    };
  }, [ydoc, provider, role, isLoading]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="text-gray-400">Chargement…</span>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-white">
      {/* Header */}
      <header className="flex items-center justify-between bg-brand-900 px-4 py-2">
        <div className="flex min-w-0 items-center gap-4">
          <h1 className="truncate text-[17px] font-medium text-white">
            {title}
          </h1>
          {role === "viewer" && (
            <span className="rounded bg-white/10 px-2 py-0.5 text-[13px] text-white/70">
              Lecture seule
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {!isSynced && (
            <span className="text-[13px] text-amber-300">Synchro…</span>
          )}
          {isOwner && (
            <Button size="sm" onClick={() => setShareModalOpen(true)}>
              Partager
            </Button>
          )}
          {isOwner && (
            <Button
              size="sm"
              variant="danger"
              onClick={() => setDeleteModalOpen(true)}
            >
              Supprimer
            </Button>
          )}
          <button
            type="button"
            onClick={() => setCommentPanelOpen((v) => !v)}
            className="relative rounded-lg px-2 py-1 text-base text-white/70 hover:bg-white/10"
          >
            <MessageSquare size={16} />
            {comments.filter((c) => !c.isResolved).length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent-500 text-[10px] text-white">
                {comments.filter((c) => !c.isResolved).length}
              </span>
            )}
          </button>
          <PresenceBar users={presence} currentRole={role} />
        </div>
      </header>

      {/* Offline banner */}
      {!isOnline && (
        <Banner
          variant="offline"
          message="Vous êtes hors-ligne — affichage de la copie locale"
        />
      )}

      {/* Deletion banner for peers */}
      {deletedByOwner && (
        <Banner
          variant="deleted"
          message="Ce document a été supprimé par son propriétaire."
        />
      )}

      {/* Synced banner */}
      {isOnline && isSynced && !deletedByOwner && (
        <Banner
          variant="synced"
          message="Synchronisé — toutes les modifications sont sauvegardées."
        />
      )}

      {/* Token validation banners for non-owners (hidden when doc is deleted) */}
      {!isOwner &&
        !deletedByOwner &&
        tokenStatus === "invalid-token" &&
        savedTokenLoaded && (
          <Banner
            variant="error"
            message="Lien invalide ou accès révoqué — vous n'avez pas accès à ce document."
          />
        )}
      {!isOwner &&
        !deletedByOwner &&
        tokenStatus === "owner-absent" &&
        (isKnownDoc(effectiveRoomId) ? (
          <Banner
            variant="unavailable"
            message="Document indisponible. En attente du propriétaire..."
          />
        ) : (
          <Banner
            variant="error"
            message="Lien invalide ou accès révoqué — vous n'avez pas accès à ce document."
          />
        ))}

      {/* Panels — visible only when access is granted */}
      {(isOwner || tokenStatus === "valid") && !deletedByOwner ? (
        <div className="flex flex-1 overflow-hidden">
          {/* Left — CodeMirror source */}
          <div
            className={`relative flex flex-col overflow-hidden ${commentPanelOpen ? "w-1/3" : "w-1/2"}`}
          >
            <div className="shrink-0 border-b border-border px-4 py-1.5">
              <span className="text-[13px] text-[#a0a0a0]">
                Markdown (source)
              </span>
            </div>
            <div ref={editorRef} className="flex-1 overflow-hidden" />
            {/* Floating comment bubble on selection */}
            {role !== "viewer" && selection && (
              <button
                type="button"
                onClick={() => {
                  setCommentSelection(selection);
                  setCommentModalOpen(true);
                }}
                className="absolute right-4 top-16 z-10 rounded-lg bg-brand-900 px-4 py-2.5 text-[13px] text-white shadow-lg hover:bg-brand-950"
              >
                + Ajouter un commentaire
              </button>
            )}
          </div>

          {/* Divider */}
          <div className="w-[5px] shrink-0 bg-border" />

          {/* Center — Rendered preview */}
          <div
            className={`flex flex-col overflow-hidden ${commentPanelOpen ? "w-1/3" : "w-1/2"}`}
          >
            <div className="shrink-0 border-b border-border px-4 py-1.5">
              <span className="text-[13px] text-[#a0a0a0]">
                Rendu (preview)
              </span>
            </div>
            <div
              className="prose prose-sm max-w-none flex-1 overflow-auto p-6"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>

          {/* Right — Comment panel */}
          {commentPanelOpen && (
            <div className="w-1/3 overflow-hidden border-l border-border">
              <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <span className="text-[15px] font-medium text-gray-900">
                  Commentaires
                </span>
              </div>
              <CommentPanel
                comments={comments}
                currentUserUUID={user?.uuid ?? ""}
                isOwner={isOwner}
                role={role}
                onDelete={deleteComment}
                onToggleResolved={toggleResolved}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-surface-0">
          <h2 className="text-[22px] text-[#c0c0c0]">Document indisponible</h2>
          <p className="text-[15px] text-[#d0d0d0]">
            Il apparaîtra dès que le propriétaire se reconnectera.
          </p>
          <span className="rounded-lg border border-accent-500 bg-accent-50 px-6 py-2 text-[13px] text-accent-500">
            En attente...
          </span>
        </div>
      )}

      <Modal
        open={isOwner && shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title="Partager le document"
      >
        <div className="flex flex-col gap-4">
          <p className="text-base text-gray-500">Accès au lien</p>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={
                shareState?.accessType === "edit" ? "primary" : "secondary"
              }
              disabled={!shareState}
              onClick={() => {
                if (!shareState) return;
                const next: DocumentAccess = {
                  ...shareState,
                  accessType: "edit",
                };
                setShareState(next);
                void saveDocumentAccess(effectiveRoomId, next);
              }}
            >
              Éditeur
            </Button>
            <Button
              size="sm"
              variant={
                shareState?.accessType === "view" ? "primary" : "secondary"
              }
              disabled={!shareState}
              onClick={() => {
                if (!shareState) return;
                const next: DocumentAccess = {
                  ...shareState,
                  accessType: "view",
                };
                setShareState(next);
                void saveDocumentAccess(effectiveRoomId, next);
              }}
            >
              Lecteur
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 rounded-lg border border-border bg-surface-0 px-4 py-2 text-sm text-gray-600 break-all">
              {shareState ? shareLink : "Chargement du lien…"}
            </div>
            <Button
              size="sm"
              loading={copyLoading}
              disabled={!shareState}
              onClick={async () => {
                if (!shareState) return;
                try {
                  setCopyLoading(true);
                  copyToClipboard(shareLink);
                  setToastMessage("Lien copié");
                } finally {
                  setCopyLoading(false);
                }
              }}
            >
              Copier
            </Button>
          </div>

          <div className="flex items-center justify-between">
            <Button
              variant="danger-ghost"
              size="sm"
              disabled={!shareState}
              onClick={() => {
                if (!shareState) return;
                const next: DocumentAccess = {
                  ...shareState,
                  accessToken: generateUUID(),
                };
                setShareState(next);
                void saveDocumentAccess(effectiveRoomId, next);
                setToastMessage("Lien révoqué, nouveau token généré");
              }}
            >
              Révoquer le lien
            </Button>
            <Button onClick={() => setShareModalOpen(false)}>Fermer</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={isOwner && deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Supprimer le document ?"
        titleClassName="text-danger"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteModalOpen(false)}
            >
              Annuler
            </Button>
            <Button variant="danger" onClick={() => void handleOwnerDelete()}>
              Supprimer
            </Button>
          </>
        }
      >
        <p className="text-base text-gray-900">
          Cette action est irréversible.
          <br />
          Le document sera supprimé pour tous les utilisateurs connectés.
        </p>
      </Modal>

      <Modal
        open={commentModalOpen}
        onClose={() => {
          setCommentModalOpen(false);
          setCommentText("");
        }}
        title="Ajouter un commentaire"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setCommentModalOpen(false);
                setCommentText("");
              }}
            >
              Annuler
            </Button>
            <Button
              disabled={!commentText.trim() || !commentSelection}
              onClick={() => {
                if (!user || !commentSelection || !commentText.trim()) return;
                addComment(
                  { name: user.username, uuid: user.uuid },
                  commentSelection.from,
                  commentSelection.to,
                  commentText.trim(),
                );
                setCommentText("");
                setCommentSelection(null);
                setCommentModalOpen(false);
                setCommentPanelOpen(true);
              }}
            >
              Ajouter
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {commentSelection && (
            <p className="text-sm text-[#a0a0a0]">
              Sélection : caractères {commentSelection.from}–
              {commentSelection.to}
            </p>
          )}
          <textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Votre commentaire…"
            rows={3}
            autoFocus
            className="w-full rounded-lg border border-border px-4 py-2.5 text-base outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
          />
        </div>
      </Modal>

      {toastMessage && (
        <Toast
          message={toastMessage}
          variant="success"
          onDismiss={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}

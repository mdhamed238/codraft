import { useParams, Link, useNavigate } from "react-router-dom";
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
import { Button, Modal, Toast, Banner } from "@/components/ui";
import {
  getDocumentAccess,
  saveDocumentAccess,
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
        accessToken: crypto.randomUUID(),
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
      <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-2">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            to="/"
            className="shrink-0 rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100"
          >
            ← Dashboard
          </Link>
          <h1 className="truncate text-sm font-medium text-gray-800">
            {title}
          </h1>
          {role === "viewer" && (
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-700">
              Lecture seule
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {!isSynced && (
            <span className="text-xs text-amber-500">Synchro…</span>
          )}
          {isOwner && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShareModalOpen(true)}
            >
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
          <PresenceBar users={presence} currentRole={role} />
        </div>
      </header>

      {/* Offline banner */}
      {!isOnline && (
        <Banner
          variant="offline"
          message="Vous êtes hors ligne — les modifications sont sauvegardées localement."
        />
      )}

      {/* Deletion banner for peers */}
      {deletedByOwner && (
        <Banner
          variant="deleted"
          message="Ce document a été supprimé par le propriétaire. Redirection…"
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
            message="En attente du propriétaire du document…"
          />
        ) : (
          <Banner
            variant="error"
            message="Lien invalide ou accès révoqué — vous n'avez pas accès à ce document."
          />
        ))}

      {/* Double panel — visible only when access is granted */}
      {(isOwner || tokenStatus === "valid") && !deletedByOwner ? (
        <div className="flex flex-1 overflow-hidden">
          {/* Left — CodeMirror source */}
          <div
            ref={editorRef}
            className="w-1/2 overflow-hidden border-r border-gray-200"
          />

          {/* Right — Rendered preview */}
          <div
            className="prose prose-sm max-w-none w-1/2 overflow-auto p-6"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center text-gray-400">
          {tokenStatus === "pending" && "Connexion en cours…"}
        </div>
      )}

      <Modal
        open={isOwner && shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title="Partager le document"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setShareModalOpen(false)}
            >
              Fermer
            </Button>
            <Button
              loading={copyLoading}
              disabled={!shareState}
              onClick={async () => {
                if (!shareState) return;
                try {
                  setCopyLoading(true);
                  await navigator.clipboard.writeText(shareLink);
                  setToastMessage("Lien copié");
                } finally {
                  setCopyLoading(false);
                }
              }}
            >
              Copier le lien
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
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
          </div>

          <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600 break-all">
            {shareState ? shareLink : "Chargement du lien…"}
          </div>

          <Button
            variant="danger"
            size="sm"
            disabled={!shareState}
            onClick={() => {
              if (!shareState) return;
              const next: DocumentAccess = {
                ...shareState,
                accessToken: crypto.randomUUID(),
              };
              setShareState(next);
              void saveDocumentAccess(effectiveRoomId, next);
              setToastMessage("Lien révoqué, nouveau token généré");
            }}
          >
            Révoquer
          </Button>
        </div>
      </Modal>

      <Modal
        open={isOwner && deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Supprimer le document ?"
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
        <p className="text-sm text-gray-600">
          Cette action supprimera le document pour vous et tous les
          collaborateurs.
        </p>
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

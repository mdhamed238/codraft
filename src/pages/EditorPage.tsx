import { useParams, Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { yCollab } from "y-codemirror.next";
import { useYDoc } from "@/hooks/useYDoc";
import { useUser } from "@/hooks/useUser";
import { renderMarkdown } from "@/lib/markdown";
import { usePresence } from "@/hooks/usePresence";
import PresenceBar from "@/components/PresenceBar";
import { Button, Modal, Toast } from "@/components/ui";
import {
  getDocumentAccess,
  saveDocumentAccess,
  type DocumentAccess,
} from "@/lib/userStore";

const DOCS_STORE_KEY = "codraft-docs";

interface StoredDoc {
  id: string;
  title: string;
  updatedAt: number;
  role: "owner" | "editor" | "viewer";
  isOwner?: boolean;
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
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [html, setHtml] = useState("");
  const { user, isLoading } = useUser();
  const effectiveRoomId = roomId ?? "default";
  const isOwner = useMemo(
    () => isOwnerDocument(effectiveRoomId),
    [effectiveRoomId],
  );
  const peerToken = useMemo(() => parsePeerTokenFromHash(), []);
  const [shareState, setShareState] = useState<DocumentAccess | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copyLoading, setCopyLoading] = useState(false);

  const { ydoc, provider, isSynced, role } = useYDoc(effectiveRoomId, {
    isOwner,
    userName: user?.username ?? "",
    userUUID: user?.uuid ?? "",
    accessToken: shareState?.accessToken ?? null,
    accessType: shareState?.accessType ?? "view",
    peerToken,
  });
  const presence = usePresence(provider);

  useEffect(() => {
    if (!effectiveRoomId || isOwner) return;
    if (role !== "editor" && role !== "viewer") return;
    upsertSharedDoc(effectiveRoomId, role);
  }, [effectiveRoomId, isOwner, role]);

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

  useEffect(() => {
    const ytext = ydoc.getText("content");
    const updateHtml = () => {
      setHtml(renderMarkdown(ytext.toString()));
    };
    ytext.observe(updateHtml);
    updateHtml();
    return () => {
      ytext.unobserve(updateHtml);
    };
  }, [ydoc]);

  useEffect(() => {
    if (!editorRef.current || !provider) return;
    const ytext = ydoc.getText("content");
    const isReadonly = role === "viewer";

    const view = new EditorView({
      parent: editorRef.current,
      extensions: [
        basicSetup,
        markdown(),
        yCollab(ytext, provider.awareness),
        EditorView.editable.of(!isReadonly),
      ],
    });

    viewRef.current = view;
    return () => {
      view.destroy();
    };
  }, [ydoc, provider, role]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="text-gray-400">Chargement…</span>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center gap-4 border-b border-gray-200 bg-white px-4 py-2">
        <Link to="/" className="text-sm text-blue-600 hover:underline">
          ← Dashboard
        </Link>
        <span className="text-sm text-gray-400">
          Room : <code className="rounded bg-gray-100 px-1">{roomId}</code>
        </span>
        <span className="text-xs text-gray-400">Rôle : {role}</span>
        {!isSynced && <span className="text-xs text-amber-500">Synchro…</span>}
        {isOwner && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setShareModalOpen(true)}
          >
            Partager
          </Button>
        )}
        <PresenceBar users={presence} currentRole={role} />
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div
          ref={editorRef}
          className="w-1/2 overflow-auto border-r border-gray-200"
        />
        <div
          className="prose w-1/2 overflow-auto p-6"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>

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

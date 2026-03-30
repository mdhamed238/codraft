import type { Role } from "@/types";
import { copyToClipboard } from "@/lib/clipboard";
import { generateUUID } from "@/lib/uuid";
import { useParams, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { EditorState, Compartment } from "@codemirror/state";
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
import {
  commentsFacet,
  focusCommentEffect,
  focusedCommentField,
  highlightPlugin,
  commentClickHandler,
} from "@/lib/commentHighlights";
import {
  MessageSquare,
  History,
  Save,
  ArrowLeft,
  Download,
} from "lucide-react";
import { Button, Modal, Toast, Banner } from "@/components/ui";
import MarkdownToolbar from "@/components/MarkdownToolbar";
import {
  toggleBold,
  toggleItalic,
  toggleStrikethrough,
  insertLink,
} from "@/lib/markdownFormatting";
import { useAutoSnapshot } from "@/hooks/useAutoSnapshot";
import { useVersionHistory } from "@/hooks/useVersionHistory";
import VersionHistoryPanel from "@/components/VersionHistoryPanel";
import { getContent } from "@/lib/yjs";
import { exportMarkdown, exportHtml, exportPdf } from "@/lib/export";
import { useClickOutside } from "@/hooks/useClickOutside";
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
import { deleteVersionsByDoc } from "@/lib/versionStore";
import {
  getDocument,
  saveDocument,
  deleteDocumentRecord,
} from "@/lib/documentStore";

function parsePeerTokenFromHash(): string | null {
  const rawHash = window.location.hash.replace(/^#/, "");
  if (!rawHash) return null;
  const params = new URLSearchParams(rawHash);
  const token = params.get("token");
  return token && token.trim() ? token : null;
}

async function upsertSharedDoc(
  roomId: string,
  role: "editor" | "viewer",
): Promise<void> {
  const existing = await getDocument(roomId);
  const now = Date.now();
  if (existing) {
    await saveDocument({ ...existing, updatedAt: now, role, isOwner: false });
  } else {
    await saveDocument({
      id: roomId,
      title: `Document partagé (${roomId.slice(0, 8)})`,
      isOwner: false,
      role,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export default function EditorPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const [editorEl, setEditorEl] = useState<HTMLDivElement | null>(null);
  const editorRefCallback = useCallback((node: HTMLDivElement | null) => {
    setEditorEl(node);
  }, []);
  const viewRef = useRef<EditorView | null>(null);
  const handleClickCommentRangeRef = useRef<(id: string) => void>(() => {});
  const [html, setHtml] = useState("");
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("CoDraft");
  const { user, isLoading } = useUser();
  const effectiveRoomId = roomId ?? "default";
  const peerToken = useMemo(() => parsePeerTokenFromHash(), []);

  // isOwner loaded asynchronously from IndexedDB (null = loading)
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  // Whether this doc is known (in IndexedDB) — for the "owner-absent" banner
  const [isKnownDoc, setIsKnownDoc] = useState(false);
  const [savedRole, setSavedRole] = useState<Role | null>(null);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);

  const [savedPeerToken, setSavedPeerToken] = useState<string | null>(null);
  const [savedTokenLoaded, setSavedTokenLoaded] = useState(!!peerToken);
  const effectivePeerToken = peerToken ?? savedPeerToken;
  const [shareState, setShareState] = useState<DocumentAccess | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copyLoading, setCopyLoading] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletedByOwner, setDeletedByOwner] = useState(false);
  const isOnline = useNetworkStatus();
  const prevOnlineRef = useRef(true);

  // Load isOwner and isKnownDoc from IndexedDB
  useEffect(() => {
    let cancelled = false;
    void getDocument(effectiveRoomId).then((doc) => {
      if (cancelled) return;
      setIsKnownDoc(!!doc);
      if (doc && !doc.isOwner && doc.role !== "owner") {
        setSavedRole(doc.role);
      }
      if (doc && (doc.isOwner || doc.role === "owner")) {
        setSavedTitle(doc.title);
      }
      const owner = peerToken
        ? false
        : doc
          ? (doc.isOwner ?? doc.role === "owner")
          : false;
      setIsOwner(owner);
      if (owner) setSavedTokenLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveRoomId, peerToken]);

  const { ydoc, provider, isSynced, role, tokenStatus } = useYDoc(
    effectiveRoomId,
    {
      isOwner: isOwner ?? false,
      userName: user?.username ?? "",
      userUUID: user?.uuid ?? "",
      accessToken: shareState?.accessToken ?? null,
      accessType: shareState?.accessType ?? "view",
      peerToken: effectivePeerToken,
      savedRole,
    },
  );
  const presence = usePresence(provider);
  const { comments, addComment, deleteComment, toggleResolved } =
    useComments(ydoc);
  const [commentPanelOpen, setCommentPanelOpen] = useState(false);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [commentQuotedText, setCommentQuotedText] = useState("");
  const [focusedCommentId, setFocusedCommentId] = useState<string | null>(null);
  const commentCompartmentRef = useRef(new Compartment());
  const [selection, setSelection] = useState<{
    from: number;
    to: number;
  } | null>(null);
  const [commentSelection, setCommentSelection] = useState<{
    from: number;
    to: number;
  } | null>(null);

  // Version history
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  useClickOutside(exportRef, () => setExportOpen(false));

  const [versionPanelOpen, setVersionPanelOpen] = useState(false);
  const [saveVersionModalOpen, setSaveVersionModalOpen] = useState(false);
  const [versionLabel, setVersionLabel] = useState("");
  const canAutoSnapshot = isSynced && (role === "owner" || role === "editor");
  useAutoSnapshot(ydoc, effectiveRoomId, user?.username ?? "", canAutoSnapshot);
  const versionHistory = useVersionHistory(
    ydoc,
    effectiveRoomId,
    user?.username ?? "",
    role,
  );
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const contentAtLoadRef = useRef<string | null>(null);

  // Insert H1 title for newly created documents
  const titleInsertedRef = useRef(false);
  useEffect(() => {
    if (!isSynced || !savedTitle || titleInsertedRef.current) return;
    if (savedTitle === "Document sans titre") return;
    const ytext = getContent(ydoc);
    if (ytext.toString().length === 0) {
      titleInsertedRef.current = true;
      ytext.insert(0, `# ${savedTitle}\n\n`);
    }
  }, [ydoc, isSynced, savedTitle]);

  // Capture content at load for unsaved changes detection
  useEffect(() => {
    if (!isSynced) return;
    contentAtLoadRef.current = getContent(ydoc).toString();
  }, [ydoc, isSynced]);

  const hasUnsavedChanges = useCallback(() => {
    if (contentAtLoadRef.current === null) return false;
    return getContent(ydoc).toString() !== contentAtLoadRef.current;
  }, [ydoc]);

  const handleBack = useCallback(() => {
    if (hasUnsavedChanges() && role !== "viewer") {
      setExitModalOpen(true);
    } else {
      navigate("/");
    }
  }, [hasUnsavedChanges, role, navigate]);

  // Panel→Editor: click comment card → scroll editor to range + highlight
  const handleClickComment = useCallback(
    (comment: { id: string; anchorStart: number; anchorEnd: number }) => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({ effects: focusCommentEffect.of(comment.id) });
      view.dispatch({
        effects: EditorView.scrollIntoView(comment.anchorStart, {
          y: "center",
        }),
      });
      setTimeout(() => {
        viewRef.current?.dispatch({
          effects: focusCommentEffect.of(null),
        });
      }, 3000);
    },
    [],
  );

  // Editor→Panel: click highlighted text → open panel + scroll to comment
  const handleClickCommentRange = useCallback(
    (commentId: string) => {
      setFocusedCommentId(commentId);
      if (!commentPanelOpen) {
        setCommentPanelOpen(true);
        setVersionPanelOpen(false);
      }
      setTimeout(() => setFocusedCommentId(null), 3000);
    },
    [commentPanelOpen],
  );

  // Keep ref in sync so the CodeMirror click handler always uses the latest version
  handleClickCommentRangeRef.current = handleClickCommentRange;

  // Warn on browser tab close/refresh if unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (role !== "viewer" && hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [role, hasUnsavedChanges]);

  // Load saved peer token from IndexedDB for returning peers (no hash in URL)
  useEffect(() => {
    if (isOwner === null || isOwner || peerToken) return;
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
    if (!effectiveRoomId || isOwner === null || isOwner) return;
    if (tokenStatus !== "valid") return;
    if (role !== "editor" && role !== "viewer") return;
    void upsertSharedDoc(effectiveRoomId, role).then(() => setIsKnownDoc(true));
  }, [effectiveRoomId, isOwner, role, tokenStatus]);

  // Persist peer token to IndexedDB for future rejoins
  useEffect(() => {
    if (
      isOwner === null ||
      isOwner ||
      tokenStatus !== "valid" ||
      !effectivePeerToken
    )
      return;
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
    if (isOwner === null || isOwner || deletedByOwner) return;
    const meta = ydoc.getMap("meta");
    const onDeleted = () => {
      setDeletedByOwner(true);
      void deleteDocumentRecord(effectiveRoomId);
      setTimeout(() => {
        void purgeLocalDocument(effectiveRoomId);
        void deleteDocumentAccess(effectiveRoomId);
        void deleteVersionsByDoc(effectiveRoomId);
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

  async function handleOwnerDelete() {
    setDeleteModalOpen(false);
    markDocumentDeleted(ydoc);
    // Mark DocRecord as deleted (keep Y.Doc for P2P propagation)
    const docRecord = await getDocument(effectiveRoomId);
    if (docRecord) {
      await saveDocument({ ...docRecord, deletedAt: Date.now() });
    }
    void deleteDocumentAccess(effectiveRoomId);
    void deleteVersionsByDoc(effectiveRoomId);
    setTimeout(() => navigate("/"), 500);
  }

  useEffect(() => {
    if (isOwner === null || !isOwner) return;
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

  // Persist H1 title back to IndexedDB so the dashboard card stays in sync
  useEffect(() => {
    if (!effectiveRoomId || title === "CoDraft") return;
    let cancelled = false;
    void getDocument(effectiveRoomId).then((doc) => {
      if (cancelled || !doc || doc.title === title) return;
      void saveDocument({ ...doc, title, updatedAt: Date.now() });
    });
    return () => {
      cancelled = true;
    };
  }, [title, effectiveRoomId]);

  // Accumulate known participants in IndexedDB for the dashboard card
  useEffect(() => {
    if (!effectiveRoomId || presence.length === 0) return;
    const names = presence.map((p) => p.user.name);
    let cancelled = false;
    void getDocument(effectiveRoomId).then((doc) => {
      if (cancelled || !doc) return;
      const existing = doc.participants ?? [];
      const merged = Array.from(new Set([...existing, ...names]));
      if (
        merged.length === existing.length &&
        merged.every((n) => existing.includes(n))
      )
        return;
      void saveDocument({ ...doc, participants: merged });
    });
    return () => {
      cancelled = true;
    };
  }, [presence, effectiveRoomId]);

  useEffect(() => {
    const ytext = ydoc.getText("content");

    const update = () => {
      const raw = ytext.toString();
      setContent(raw);
      setHtml(renderMarkdown(raw));
      setTitle(extractTitle(raw));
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
    if (!editorEl || !provider || isLoading) return;
    const ytext = ydoc.getText("content");
    const isReadonly = role === "viewer";

    const state = EditorState.create({
      doc: ytext.toString(),
      extensions: [
        basicSetup,
        markdown(),
        keymap.of([
          indentWithTab,
          {
            key: "Mod-b",
            run: (v) => {
              toggleBold(v);
              return true;
            },
          },
          {
            key: "Mod-i",
            run: (v) => {
              toggleItalic(v);
              return true;
            },
          },
          {
            key: "Mod-k",
            run: (v) => {
              insertLink(v);
              return true;
            },
          },
          {
            key: "Mod-Shift-x",
            run: (v) => {
              toggleStrikethrough(v);
              return true;
            },
          },
        ]),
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
        commentCompartmentRef.current.of(commentsFacet.of(comments)),
        focusedCommentField,
        highlightPlugin,
        commentClickHandler((id) => handleClickCommentRangeRef.current(id)),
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

    const view = new EditorView({ state, parent: editorEl });

    viewRef.current = view;
    return () => {
      view.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorEl, ydoc, provider, role, isLoading]);

  // Reconfigure comment highlights when comments change
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: commentCompartmentRef.current.reconfigure(
        commentsFacet.of(comments),
      ),
    });
  }, [comments]);

  const { wordCount } = useMemo(() => {
    const stripped = content
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`[^`]*`/g, " ")
      .replace(/!\[.*?\]\(.*?\)/g, " ")
      .replace(/\[.*?\]\(.*?\)/g, " ")
      .replace(/[#*_~>|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const wc = stripped.length === 0 ? 0 : stripped.split(" ").length;
    return { wordCount: wc };
  }, [content]);

  if (isLoading || isOwner === null) {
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
          <button
            type="button"
            onClick={handleBack}
            className="shrink-0 rounded-lg p-1.5 text-white/70 hover:bg-white/10"
            title="Retour au dashboard"
          >
            <ArrowLeft size={18} />
          </button>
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
          {role !== "viewer" && (
            <button
              type="button"
              onClick={() => setSaveVersionModalOpen(true)}
              className="rounded-lg px-2 py-1 text-white/70 hover:bg-white/10"
              title="Sauvegarder une version"
            >
              <Save size={16} />
            </button>
          )}
          {role !== "viewer" && (
            <button
              type="button"
              onClick={() => {
                setVersionPanelOpen((v) => !v);
                if (!versionPanelOpen) setCommentPanelOpen(false);
              }}
              className="rounded-lg px-2 py-1 text-white/70 hover:bg-white/10"
              title="Historique des versions"
            >
              <History size={16} />
            </button>
          )}
          {/* Export dropdown */}
          <div ref={exportRef} className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className="rounded-lg px-2 py-1 text-white/70 hover:bg-white/10"
              title="Exporter"
            >
              <Download size={16} />
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-gray-200 bg-white shadow-lg py-1">
                <button
                  type="button"
                  onClick={() => {
                    exportMarkdown(ydoc.getText("content").toString(), title);
                    setExportOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left text-[14px] text-gray-700 hover:bg-gray-50"
                >
                  Markdown (.md)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportHtml(html, title);
                    setExportOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left text-[14px] text-gray-700 hover:bg-gray-50"
                >
                  HTML (.html)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    void exportPdf(html, title);
                  }}
                  className="w-full px-4 py-2 text-left text-[14px] text-gray-700 hover:bg-gray-50"
                >
                  PDF (imprimer)
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setCommentPanelOpen((v) => !v);
              if (!commentPanelOpen) setVersionPanelOpen(false);
            }}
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
      {isOnline &&
        isSynced &&
        !deletedByOwner &&
        (isOwner || tokenStatus === "valid") && (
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
        (isKnownDoc || effectivePeerToken ? (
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
            data-print-hide
            className={`relative flex flex-col overflow-hidden ${commentPanelOpen || versionPanelOpen ? "w-1/3" : "w-1/2"}`}
          >
            <div className="shrink-0 border-b border-border px-4 py-1.5">
              <span className="text-[13px] text-[#a0a0a0]">
                Markdown (source)
              </span>
            </div>
            <MarkdownToolbar viewRef={viewRef} role={role} />
            <div ref={editorRefCallback} className="flex-1 overflow-hidden" />
            {content.length > 0 && (
              <div className="shrink-0 border-t border-border px-4 py-1 text-[12px] text-[#a0a0a0] select-none">
                {wordCount} mot{wordCount !== 1 ? "s" : ""}
              </div>
            )}
            {/* Floating comment bubble on selection */}
            {selection && (
              <button
                type="button"
                onClick={() => {
                  setCommentSelection(selection);
                  setCommentQuotedText(
                    viewRef.current?.state.sliceDoc(
                      selection.from,
                      selection.to,
                    ) ?? "",
                  );
                  setCommentModalOpen(true);
                }}
                className="absolute right-4 top-16 z-10 rounded-lg bg-brand-900 px-4 py-2.5 text-[13px] text-white shadow-lg hover:bg-brand-950"
              >
                + Ajouter un commentaire
              </button>
            )}
          </div>

          {/* Divider */}
          <div data-print-hide className="w-[5px] shrink-0 bg-border" />

          {/* Center — Rendered preview */}
          <div
            data-print-content
            className={`flex flex-col overflow-hidden ${commentPanelOpen || versionPanelOpen ? "w-1/3" : "w-1/2"}`}
          >
            <div
              data-print-hide
              className="shrink-0 border-b border-border px-4 py-1.5"
            >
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
            <div
              data-print-hide
              className="w-1/3 overflow-hidden border-l border-border"
            >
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
                onClickComment={handleClickComment}
                focusedCommentId={focusedCommentId}
              />
            </div>
          )}

          {/* Right — Version history panel */}
          {versionPanelOpen && (
            <div
              data-print-hide
              className="flex w-1/3 flex-col overflow-hidden border-l border-border"
            >
              <div className="shrink-0 border-b border-border px-3 py-2">
                <span className="text-[15px] font-medium text-gray-900">
                  Historique des versions
                </span>
              </div>
              <VersionHistoryPanel
                versions={versionHistory.versions}
                loading={versionHistory.loading}
                onRefresh={versionHistory.refresh}
                onDelete={versionHistory.deleteVersion}
                onPreview={versionHistory.previewVersion}
                onRollback={versionHistory.rollback}
                currentContent={getContent(ydoc).toString()}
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
                  commentQuotedText,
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
          {commentQuotedText && (
            <div className="line-clamp-3 rounded border-l-2 border-accent-500 bg-accent-50 px-3 py-2 text-[13px] italic text-gray-600">
              &ldquo;{commentQuotedText}&rdquo;
            </div>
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

      {/* Manual version save modal */}
      <Modal
        open={saveVersionModalOpen}
        onClose={() => {
          setSaveVersionModalOpen(false);
          setVersionLabel("");
        }}
        title="Sauvegarder une version"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setSaveVersionModalOpen(false);
                setVersionLabel("");
              }}
            >
              Annuler
            </Button>
            <Button
              disabled={!versionLabel.trim()}
              onClick={() => {
                versionHistory.createManualVersion(versionLabel.trim());
                contentAtLoadRef.current = getContent(ydoc).toString();
                setSaveVersionModalOpen(false);
                setVersionLabel("");
                setToastMessage("Version sauvegardee");
              }}
            >
              Sauvegarder
            </Button>
          </>
        }
      >
        <input
          type="text"
          value={versionLabel}
          onChange={(e) => setVersionLabel(e.target.value)}
          placeholder="Nom de la version..."
          autoFocus
          className="w-full rounded-lg border border-border px-4 py-2.5 text-base outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
        />
      </Modal>

      {/* Exit confirmation modal */}
      <Modal
        open={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        title="Modifications non sauvegardees"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setExitModalOpen(false);
                navigate("/");
              }}
            >
              Quitter sans sauvegarder
            </Button>
            <Button
              onClick={() => {
                const label = `Avant depart — ${new Date().toLocaleString("fr-FR")}`;
                versionHistory.createManualVersion(label);
                contentAtLoadRef.current = getContent(ydoc).toString();
                setExitModalOpen(false);
                navigate("/");
              }}
            >
              Sauvegarder et quitter
            </Button>
          </>
        }
      >
        <p className="text-base text-gray-900">
          Vous avez des modifications depuis votre derniere sauvegarde de
          version. Voulez-vous sauvegarder avant de quitter ?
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

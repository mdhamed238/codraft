import { useParams, Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { yCollab } from "y-codemirror.next";
import { useYDoc } from "@/hooks/useYDoc";
import { useUser } from "@/hooks/useUser";
import { renderMarkdown } from "@/lib/markdown";
import { usePresence } from "@/hooks/usePresence";
import PresenceBar from "@/components/PresenceBar";

export default function EditorPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [html, setHtml] = useState("");
  const { user, isLoading } = useUser();

  // TODO (UI-8): isOwner et peerToken seront déterminés par
  // les métadonnées IndexedDB et le token dans l'URL (#room=...&token=...)
  const { ydoc, provider, isSynced, role } = useYDoc(roomId ?? "default", {
    isOwner: true,
    userName: user?.username ?? "",
    userUUID: user?.uuid ?? "",
    accessToken: null,
    accessType: "edit",
  });
  const presence = usePresence(provider);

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
    </div>
  );
}

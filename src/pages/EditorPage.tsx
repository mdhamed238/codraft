import { useParams, Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { EditorView, basicSetup } from "codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { yCollab } from "y-codemirror.next";
import { useYDoc } from "@/hooks/useYDoc";
import { renderMarkdown } from "@/lib/markdown";

export default function EditorPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [html, setHtml] = useState("");
  const { ydoc, provider, isSynced } = useYDoc(roomId ?? "default");

  // Observe Y.Text changes and update preview (subscription pattern — lint-safe)
  useEffect(() => {
    const ytext = ydoc.getText("content");

    const updateHtml = () => {
      setHtml(renderMarkdown(ytext.toString()));
    };

    ytext.observe(updateHtml);
    // Initial render from current content
    updateHtml();

    return () => {
      ytext.unobserve(updateHtml);
    };
  }, [ydoc]);

  // Create CodeMirror editor once provider is ready
  useEffect(() => {
    if (!editorRef.current || !provider) return;

    const ytext = ydoc.getText("content");

    const view = new EditorView({
      parent: editorRef.current,
      extensions: [basicSetup, markdown(), yCollab(ytext, provider.awareness)],
    });

    viewRef.current = view;

    return () => {
      view.destroy();
    };
  }, [ydoc, provider]);

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <header className="flex items-center gap-4 border-b border-gray-200 bg-white px-4 py-2">
        <Link to="/" className="text-sm text-blue-600 hover:underline">
          ← Dashboard
        </Link>
        <span className="text-sm text-gray-400">
          Room : <code className="rounded bg-gray-100 px-1">{roomId}</code>
        </span>
        {!isSynced && (
          <span className="text-xs text-amber-500">Chargement…</span>
        )}
      </header>

      {/* Double panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left — CodeMirror source */}
        <div
          ref={editorRef}
          className="w-1/2 overflow-auto border-r border-gray-200"
        />

        {/* Right — Rendered preview */}
        <div
          className="prose w-1/2 overflow-auto p-6"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
}

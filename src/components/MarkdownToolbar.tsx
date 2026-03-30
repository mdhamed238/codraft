import type { RefObject } from "react";
import type { EditorView } from "@codemirror/view";
import {
  Heading1,
  Heading2,
  Heading3,
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  Code,
  FileCode,
  Link,
  Quote,
  Minus,
  type LucideIcon,
} from "lucide-react";
import {
  toggleBold,
  toggleItalic,
  toggleStrikethrough,
  toggleInlineCode,
  insertHeading,
  insertUnorderedList,
  insertOrderedList,
  insertCodeBlock,
  insertLink,
  insertBlockquote,
  insertHorizontalRule,
} from "@/lib/markdownFormatting";

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ToolbarButton({
  icon: Icon,
  title,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="rounded p-1.5 text-[#808080] hover:bg-gray-100 hover:text-gray-700 transition-colors"
    >
      <Icon size={16} />
    </button>
  );
}

function Separator() {
  return <div className="mx-1 h-5 w-px bg-border" />;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface MarkdownToolbarProps {
  viewRef: RefObject<EditorView | null>;
  role: string;
}

export default function MarkdownToolbar({
  viewRef,
  role,
}: MarkdownToolbarProps) {
  if (role === "viewer") return null;

  const run = (fn: (view: EditorView) => void) => () => {
    const view = viewRef.current;
    if (view) fn(view);
  };

  return (
    <div className="shrink-0 flex items-center gap-0.5 border-b border-border px-2 py-1">
      {/* Headers */}
      <ToolbarButton
        icon={Heading1}
        title="Titre 1"
        onClick={run((v) => insertHeading(v, 1))}
      />
      <ToolbarButton
        icon={Heading2}
        title="Titre 2"
        onClick={run((v) => insertHeading(v, 2))}
      />
      <ToolbarButton
        icon={Heading3}
        title="Titre 3"
        onClick={run((v) => insertHeading(v, 3))}
      />

      <Separator />

      {/* Inline formatting */}
      <ToolbarButton
        icon={Bold}
        title="Gras (Ctrl+B)"
        onClick={run(toggleBold)}
      />
      <ToolbarButton
        icon={Italic}
        title="Italique (Ctrl+I)"
        onClick={run(toggleItalic)}
      />
      <ToolbarButton
        icon={Strikethrough}
        title="Barré (Ctrl+Shift+X)"
        onClick={run(toggleStrikethrough)}
      />

      <Separator />

      {/* Lists */}
      <ToolbarButton
        icon={List}
        title="Liste à puces"
        onClick={run(insertUnorderedList)}
      />
      <ToolbarButton
        icon={ListOrdered}
        title="Liste numérotée"
        onClick={run(insertOrderedList)}
      />

      <Separator />

      {/* Code */}
      <ToolbarButton
        icon={Code}
        title="Code en ligne"
        onClick={run(toggleInlineCode)}
      />
      <ToolbarButton
        icon={FileCode}
        title="Bloc de code"
        onClick={run(insertCodeBlock)}
      />

      <Separator />

      {/* Other */}
      <ToolbarButton
        icon={Link}
        title="Lien (Ctrl+K)"
        onClick={run(insertLink)}
      />
      <ToolbarButton
        icon={Quote}
        title="Citation"
        onClick={run(insertBlockquote)}
      />
      <ToolbarButton
        icon={Minus}
        title="Ligne horizontale"
        onClick={run(insertHorizontalRule)}
      />
    </div>
  );
}

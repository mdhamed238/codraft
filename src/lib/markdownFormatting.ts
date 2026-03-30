import type { EditorView } from "@codemirror/view";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Wrap/unwrap the current selection with a prefix and suffix.
 * If nothing is selected, insert `prefix + placeholder + suffix` and select
 * the placeholder so the user can type over it.
 */
function wrapSelection(
  view: EditorView,
  prefix: string,
  suffix: string,
  placeholder = "texte",
) {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);

  // Check if already wrapped → unwrap
  const before = view.state.sliceDoc(from - prefix.length, from);
  const after = view.state.sliceDoc(to, to + suffix.length);
  if (before === prefix && after === suffix) {
    view.dispatch({
      changes: [
        { from: from - prefix.length, to: from, insert: "" },
        { from: to, to: to + suffix.length, insert: "" },
      ],
      selection: {
        anchor: from - prefix.length,
        head: to - prefix.length,
      },
    });
    view.focus();
    return;
  }

  const inner = selected.length > 0 ? selected : placeholder;
  const replacement = `${prefix}${inner}${suffix}`;
  view.dispatch({
    changes: { from, to, insert: replacement },
    selection: {
      anchor: from + prefix.length,
      head: from + prefix.length + inner.length,
    },
  });
  view.focus();
}

/**
 * Toggle a line-prefix (e.g. `# `, `- `, `> `) on every line touched by the
 * current selection.  If ALL lines already have the prefix the prefix is
 * removed; otherwise it is added to lines that lack it.
 */
function toggleLinePrefix(view: EditorView, prefix: string) {
  const { from, to } = view.state.selection.main;
  const startLine = view.state.doc.lineAt(from);
  const endLine = view.state.doc.lineAt(to);

  const lines: {
    line: ReturnType<typeof view.state.doc.lineAt>;
    has: boolean;
  }[] = [];
  for (let n = startLine.number; n <= endLine.number; n++) {
    const line = view.state.doc.line(n);
    lines.push({ line, has: line.text.startsWith(prefix) });
  }

  const allHave = lines.every((l) => l.has);

  const changes = lines
    .map(({ line, has }) => {
      if (allHave) {
        // Remove prefix
        return { from: line.from, to: line.from + prefix.length, insert: "" };
      }
      if (!has) {
        return { from: line.from, to: line.from, insert: prefix };
      }
      return null;
    })
    .filter((c) => c !== null);

  if (changes.length > 0) {
    view.dispatch({ changes });
  }
  view.focus();
}

// ---------------------------------------------------------------------------
// Public formatting functions
// ---------------------------------------------------------------------------

export function toggleBold(view: EditorView) {
  wrapSelection(view, "**", "**");
}

export function toggleItalic(view: EditorView) {
  wrapSelection(view, "*", "*");
}

export function toggleStrikethrough(view: EditorView) {
  wrapSelection(view, "~~", "~~");
}

export function toggleInlineCode(view: EditorView) {
  wrapSelection(view, "`", "`", "code");
}

export function insertHeading(view: EditorView, level: 1 | 2 | 3) {
  const prefix = "#".repeat(level) + " ";
  const { from } = view.state.selection.main;
  const line = view.state.doc.lineAt(from);

  // If the line already has this heading level, remove it
  if (line.text.startsWith(prefix)) {
    view.dispatch({
      changes: { from: line.from, to: line.from + prefix.length, insert: "" },
    });
    view.focus();
    return;
  }

  // Remove any existing heading prefix (e.g. switching from ## to ###)
  const match = line.text.match(/^#{1,6}\s/);
  const removeLen = match ? match[0].length : 0;

  view.dispatch({
    changes: {
      from: line.from,
      to: line.from + removeLen,
      insert: prefix,
    },
  });
  view.focus();
}

export function insertUnorderedList(view: EditorView) {
  toggleLinePrefix(view, "- ");
}

export function insertOrderedList(view: EditorView) {
  const { from, to } = view.state.selection.main;
  const startLine = view.state.doc.lineAt(from);
  const endLine = view.state.doc.lineAt(to);

  const lines: {
    line: ReturnType<typeof view.state.doc.lineAt>;
    has: boolean;
  }[] = [];
  for (let n = startLine.number; n <= endLine.number; n++) {
    const line = view.state.doc.line(n);
    lines.push({ line, has: /^\d+\.\s/.test(line.text) });
  }

  const allHave = lines.every((l) => l.has);

  const changes = lines
    .map(({ line, has }, i) => {
      if (allHave) {
        const m = line.text.match(/^\d+\.\s/);
        return m
          ? { from: line.from, to: line.from + m[0].length, insert: "" }
          : null;
      }
      if (!has) {
        return { from: line.from, to: line.from, insert: `${i + 1}. ` };
      }
      return null;
    })
    .filter((c) => c !== null);

  if (changes.length > 0) {
    view.dispatch({ changes });
  }
  view.focus();
}

export function insertCodeBlock(view: EditorView) {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);
  const inner = selected.length > 0 ? selected : "code";
  const replacement = `\`\`\`\n${inner}\n\`\`\``;

  view.dispatch({
    changes: { from, to, insert: replacement },
    selection: {
      anchor: from + 4, // after ```\n
      head: from + 4 + inner.length,
    },
  });
  view.focus();
}

export function insertLink(view: EditorView) {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);
  const label = selected.length > 0 ? selected : "texte";
  const replacement = `[${label}](url)`;

  view.dispatch({
    changes: { from, to, insert: replacement },
    // Select "url" so the user can type the URL
    selection: {
      anchor: from + label.length + 3, // after [label](
      head: from + label.length + 3 + 3, // select "url"
    },
  });
  view.focus();
}

export function insertBlockquote(view: EditorView) {
  toggleLinePrefix(view, "> ");
}

export function insertHorizontalRule(view: EditorView) {
  const { from } = view.state.selection.main;
  const line = view.state.doc.lineAt(from);
  // Insert on a new line
  const needsNewline = line.text.length > 0;
  const insert = needsNewline ? "\n---\n" : "---\n";
  const insertFrom = needsNewline ? line.to : line.from;

  view.dispatch({
    changes: { from: insertFrom, to: insertFrom, insert },
    selection: { anchor: insertFrom + insert.length },
  });
  view.focus();
}

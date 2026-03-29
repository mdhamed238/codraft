import {
  Facet,
  StateField,
  StateEffect,
  RangeSetBuilder,
} from "@codemirror/state";
import {
  ViewPlugin,
  Decoration,
  type DecorationSet,
  EditorView,
  type ViewUpdate,
} from "@codemirror/view";
import type { CommentObject } from "@/types";

export const commentsFacet = Facet.define<CommentObject[], CommentObject[]>({
  combine: (values) => values.flat(),
});

export const focusCommentEffect = StateEffect.define<string | null>();

export const focusedCommentField = StateField.define<string | null>({
  create: () => null,
  update(value, tr) {
    for (const e of tr.effects) {
      if (e.is(focusCommentEffect)) return e.value;
    }
    return value;
  },
});

const highlightMark = Decoration.mark({ class: "cm-comment-highlight" });
const activeMark = Decoration.mark({
  class: "cm-comment-highlight cm-comment-highlight-active",
});

function buildDecorations(view: EditorView): DecorationSet {
  const comments = view.state.facet(commentsFacet);
  const focusedId = view.state.field(focusedCommentField);
  const builder = new RangeSetBuilder<Decoration>();
  const docLen = view.state.doc.length;

  const valid = comments
    .filter(
      (c) =>
        !c.isResolved && c.anchorStart < c.anchorEnd && c.anchorEnd <= docLen,
    )
    .sort((a, b) => a.anchorStart - b.anchorStart);

  for (const c of valid) {
    builder.add(
      c.anchorStart,
      c.anchorEnd,
      c.id === focusedId ? activeMark : highlightMark,
    );
  }
  return builder.finish();
}

export const highlightPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildDecorations(view);
    }
    update(_update: ViewUpdate) {
      this.decorations = buildDecorations(_update.view);
    }
  },
  { decorations: (v) => v.decorations },
);

export function commentClickHandler(
  onClickCommentRange: (commentId: string) => void,
) {
  return EditorView.domEventHandlers({
    click(event: MouseEvent, view: EditorView) {
      const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
      if (pos == null) return false;
      const comments = view.state.facet(commentsFacet);
      const hit = comments.find(
        (c) => !c.isResolved && pos >= c.anchorStart && pos < c.anchorEnd,
      );
      if (hit) {
        onClickCommentRange(hit.id);
      }
      return false;
    },
  });
}

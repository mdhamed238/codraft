import { generateUUID } from "@/lib/uuid";
import { useCallback, useEffect, useState } from "react";
import * as Y from "yjs";
import type { CommentObject } from "@/types";

interface StoredComment {
  id: string;
  authorName: string;
  authorUUID: string;
  anchorStartRel: unknown;
  anchorEndRel: unknown;
  text: string;
  quotedText?: string;
  createdAt: number;
  isResolved: boolean;
}

function toAbsolute(doc: Y.Doc, relJson: unknown): number | null {
  try {
    const rel = Y.createRelativePositionFromJSON(relJson);
    const abs = Y.createAbsolutePositionFromRelativePosition(rel, doc);
    return abs?.index ?? null;
  } catch {
    return null;
  }
}

function buildComments(doc: Y.Doc): {
  comments: CommentObject[];
  toDelete: string[];
} {
  const map = doc.getMap<string>("comments");
  const result: CommentObject[] = [];
  const toDelete: string[] = [];

  map.forEach((json) => {
    try {
      const stored = JSON.parse(json) as StoredComment;
      const start = toAbsolute(doc, stored.anchorStartRel);
      const end = toAbsolute(doc, stored.anchorEndRel);
      if (start == null || end == null) return;

      if (start === end) {
        toDelete.push(stored.id);
        return;
      }

      result.push({
        id: stored.id,
        authorName: stored.authorName,
        authorUUID: stored.authorUUID,
        anchorStart: start,
        anchorEnd: end,
        text: stored.text,
        quotedText: stored.quotedText ?? "",
        createdAt: stored.createdAt,
        isResolved: stored.isResolved,
      });
    } catch {
      // skip malformed entries
    }
  });

  return {
    comments: result.sort((a, b) => a.createdAt - b.createdAt),
    toDelete,
  };
}

export function useComments(ydoc: Y.Doc) {
  const [comments, setComments] = useState<CommentObject[]>([]);

  useEffect(() => {
    const map = ydoc.getMap<string>("comments");
    const ytext = ydoc.getText("content");

    const refresh = () => {
      const { comments: built, toDelete } = buildComments(ydoc);
      setComments(built);
      if (toDelete.length > 0) {
        queueMicrotask(() => {
          ydoc.transact(() => {
            const m = ydoc.getMap<string>("comments");
            for (const id of toDelete) {
              m.delete(id);
            }
          });
        });
      }
    };

    refresh();
    map.observe(refresh);
    ytext.observe(refresh);
    return () => {
      map.unobserve(refresh);
      ytext.unobserve(refresh);
    };
  }, [ydoc]);

  const addComment = useCallback(
    (
      author: { name: string; uuid: string },
      anchorStart: number,
      anchorEnd: number,
      text: string,
      quotedText: string,
    ) => {
      const ytext = ydoc.getText("content");
      const startRel = Y.createRelativePositionFromTypeIndex(
        ytext,
        anchorStart,
      );
      const endRel = Y.createRelativePositionFromTypeIndex(ytext, anchorEnd);

      const id = generateUUID();
      const stored: StoredComment = {
        id,
        authorName: author.name,
        authorUUID: author.uuid,
        anchorStartRel: Y.relativePositionToJSON(startRel),
        anchorEndRel: Y.relativePositionToJSON(endRel),
        text,
        quotedText,
        createdAt: Date.now(),
        isResolved: false,
      };

      ydoc.getMap<string>("comments").set(id, JSON.stringify(stored));
    },
    [ydoc],
  );

  const deleteComment = useCallback(
    (id: string) => {
      ydoc.getMap("comments").delete(id);
    },
    [ydoc],
  );

  const toggleResolved = useCallback(
    (id: string) => {
      const map = ydoc.getMap<string>("comments");
      const json = map.get(id);
      if (!json) return;
      try {
        const stored = JSON.parse(json) as StoredComment;
        map.set(
          id,
          JSON.stringify({ ...stored, isResolved: !stored.isResolved }),
        );
      } catch {
        // skip
      }
    },
    [ydoc],
  );

  return { comments, addComment, deleteComment, toggleResolved };
}

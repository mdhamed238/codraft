import { remark } from "remark";
import remarkGfm from "remark-gfm";
import remarkHtml from "remark-html";
import DOMPurify from "dompurify";

const processor = remark().use(remarkGfm).use(remarkHtml, { sanitize: false });

/**
 * Convert Markdown source to sanitized HTML.
 * Uses remark for parsing/rendering and DOMPurify for XSS protection.
 */
export function renderMarkdown(source: string): string {
  const raw = processor.processSync(source).toString();
  return DOMPurify.sanitize(raw);
}

/**
 * Extract the first H1 title from Markdown source.
 * Returns "Document sans titre" if no H1 is found.
 */
export function extractTitle(source: string): string {
  const match = source.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : "Document sans titre";
}

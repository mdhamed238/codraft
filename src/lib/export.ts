export function exportMarkdown(content: string, title: string): void {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFilename(title)}.md`);
}

export function exportHtml(html: string, title: string): void {
  const doc = buildHtmlDocument(html, title);
  const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
  triggerDownload(blob, `${sanitizeFilename(title)}.html`);
}

export async function exportPdf(html: string, title: string): Promise<void> {
  const { default: html2pdf } = await import("html2pdf.js");
  const container = document.createElement("div");
  container.innerHTML = buildHtmlDocument(html, title);
  const body = container.querySelector("body");
  const content = body ?? container;
  await html2pdf()
    .set({
      margin: 10,
      filename: `${sanitizeFilename(title)}.pdf`,
      html2canvas: { scale: 2 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    })
    .from(content)
    .save();
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilename(name: string): string {
  return (
    name.replace(/[^a-zA-Z0-9_\-\u00C0-\u024F ]/g, "_").trim() || "document"
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHtmlDocument(html: string, title: string): string {
  const styles = `
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      font-size: 16px; line-height: 1.6; color: #1a1a1a;
      max-width: 800px; margin: 0 auto; padding: 2rem 1.5rem; background: #fff;
    }
    h1 { font-size: 2em; font-weight: 700; line-height: 1.2; margin: 0.67em 0; }
    h2 { font-size: 1.5em; font-weight: 600; line-height: 1.25; margin: 0.83em 0; }
    h3 { font-size: 1.25em; font-weight: 600; line-height: 1.3; margin: 1em 0; }
    h4 { font-size: 1em; font-weight: 500; line-height: 1.35; margin: 1.33em 0; }
    h5 { font-size: 0.875em; font-weight: 500; margin: 1.67em 0; }
    h6 { font-size: 0.75em; font-weight: 500; margin: 2.33em 0; }
    p { margin: 0.75em 0; }
    ul { list-style-type: disc; padding-left: 1.5em; margin: 0.75em 0; }
    ol { list-style-type: decimal; padding-left: 1.5em; margin: 0.75em 0; }
    li { margin: 0.25em 0; }
    code {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 0.875em; background: #f0f0f0;
      border: 1px solid #e2e2e2; border-radius: 4px; padding: 0.1em 0.35em;
    }
    pre {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 0.875em; background: #f0f0f0; border: 1px solid #e2e2e2;
      border-radius: 6px; padding: 1em 1.25em; margin: 1em 0; overflow-x: auto;
    }
    pre code { background: none; border: none; padding: 0; font-size: 1em; }
    blockquote {
      border-left: 3px solid #4f6ef7; margin: 1em 0;
      padding: 0.25em 0 0.25em 1em; color: #555; font-style: italic;
    }
    hr { border: none; border-top: 1px solid #e2e2e2; margin: 1.5em 0; }
    a { color: #4f6ef7; text-decoration: underline; text-underline-offset: 2px; }
    strong { font-weight: 700; }
    em { font-style: italic; }
    del { text-decoration: line-through; color: #888; }
    table { width: 100%; border-collapse: collapse; margin: 1em 0; font-size: 0.9em; }
    th { text-align: left; font-weight: 600; background: #f0f0f0; border: 1px solid #e2e2e2; padding: 0.5em 0.75em; }
    td { border: 1px solid #e2e2e2; padding: 0.5em 0.75em; }
    tr:nth-child(even) td { background: #f8f8f8; }
  `.trim();

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>${styles}</style>
</head>
<body>
${html}
</body>
</html>`;
}

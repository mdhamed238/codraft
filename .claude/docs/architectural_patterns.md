# Architectural Patterns

## Variant-Based Styling with Record Maps
Components map variant/role strings to Tailwind CSS class strings via `Record<Variant, string>` constants for type-safe styling without conditionals.
- `src/components/ui/Button.tsx:13` — `variantClasses` and `sizeClasses` records
- `src/components/ui/Badge.tsx:7` — `roleClasses` record
- `src/components/ui/Toast.tsx:12` — `typeClasses` record
- `src/components/ui/Banner.tsx:17` — `typeConfig` record
- Why: eliminates switch/if chains, TypeScript catches invalid variants at compile time.

## useEffect with Cleanup
Every side effect registers a cleanup function to prevent memory leaks. Dependency arrays are always explicit.
- `src/components/ui/Modal.tsx:16` — keyboard listener cleanup
- `src/components/ui/Toast.tsx:19` — auto-dismiss timer cleanup
- `src/pages/EditorPage.tsx:17` — Y.Text observer cleanup
- `src/pages/EditorPage.tsx:34` — CodeMirror EditorView destroy
- `src/hooks/useYDoc.ts:37` — Yjs provider disconnect cleanup
- Why: Yjs providers and CodeMirror views hold WebRTC connections and DOM nodes that must be explicitly released.

## Yjs Provider Factory Pattern
`src/lib/yjs.ts` exposes thin factory functions; consumers never call Yjs constructors directly.
- `src/lib/yjs.ts:15` — `createYDoc`, `createWebRTCProvider`, `createIndexedDBProvider`
- `src/hooks/useYDoc.ts:20` — consumes factories to initialize doc + providers
- `src/pages/EditorPage.tsx:1` — consumes `useYDoc` result; never touches Yjs directly
- Why: decouples provider configuration (signaling servers, room naming) from component code; makes mocking straightforward.

## Y.Text Observation → React State
Components subscribe to `Y.Text.observe` to bridge Yjs mutations into React renders, then unobserve on cleanup.
- `src/pages/EditorPage.tsx:17` — observes `ydoc.getText("content")` to drive HTML preview state
- `src/hooks/useYDoc.ts:37` — observes provider `synced` events to update external store snapshot
- `src/lib/markdown.ts:11` — `renderMarkdown` is the pure transform called inside every observer callback
- Why: Yjs mutations happen outside React's reconciliation cycle; observation is the canonical bridge.

## Markdown Render Pipeline (parse → sanitize)
All Markdown-to-HTML conversion goes through `remark → remarkHtml → DOMPurify` in sequence.
- `src/lib/markdown.ts:1` — pipeline definition with `DOMPurify.sanitize`
- `src/pages/EditorPage.tsx:7` — imports `renderMarkdown` for preview pane
- `src/pages/EditorPage.tsx:21` — calls `renderMarkdown(ytext.toString())` inside observer
- Why: raw `remark-html` output can contain unsafe HTML; DOMPurify is the XSS boundary before `dangerouslySetInnerHTML`.

## User Color Palette (CSS vars + utility)
8 user colors are declared as CSS custom properties and accessed through `getUserColor(index)` so cursors and avatars stay consistent.
- `src/globals.css:1` — `--color-user-1` … `--color-user-8` declarations
- `src/lib/userColors.ts:1` — `USER_COLORS` array + `getUserColor(index)` with modulo wrapping
- `src/components/ui/Avatar.tsx:21` — applies `getUserColor(colorIndex)` as inline background style
- Why: centralizes color assignment so adding a new color only requires one change in two places.

## Barrel Export for UI Components
`src/components/ui/index.ts` re-exports all design system components so consumers use a single import path.
- `src/components/ui/index.ts:1` — all six components exported
- `src/components/ui/Button.tsx`, `Badge.tsx`, `Avatar.tsx`, `Banner.tsx`, `Modal.tsx`, `Toast.tsx` — each a default export consumed via the barrel
- Why: avoids deep import paths scattered across pages; rename or move a component by updating only `index.ts`.

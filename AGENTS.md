# CoDraft — Project Guide

## Project Overview
CoDraft is a collaborative Markdown editor with real-time P2P synchronization via WebRTC and CRDT (Yjs). Multiple users can edit documents simultaneously with live preview, offline persistence via IndexedDB, and colored cursors per user.

## Tech Stack
- React 19.2.4, TypeScript ~5.9.3, Vite 8.0.1
- Yjs 13.6.30 (CRDT), y-webrtc 10.3.0 (P2P sync), y-indexeddb 9.0.12 (persistence)
- y-codemirror.next 0.3.5, CodeMirror 6.0.2, @codemirror/lang-markdown 6.5.0
- remark 15.0.1, remark-html 16.0.1, dompurify 3.3.3
- react-router-dom 7.13.2, lucide-react 1.0.1, tailwindcss 4.2.2
- ESLint 9.39.4, prettier 3.8.1

## Key Directories

| Path | Purpose |
|---|---|
| `src/pages/` | Route-level components (EditorPage, DashboardPage) |
| `src/components/ui/` | Design system: Button, Badge, Avatar, Banner, Modal, Toast |
| `src/hooks/` | Custom React hooks (useYDoc — Yjs lifecycle & sync) |
| `src/lib/` | Pure utilities: yjs.ts (provider factories), markdown.ts (render pipeline), userColors.ts |
| `src/store/` | Reserved for state management (currently empty) |
| `src/types/` | Reserved for shared TypeScript types (currently empty) |
| `public/` | Static assets |

## Essential Commands
- `npm run dev` — Vite dev server with HMR
- `npm run build` — TypeScript check + production build
- `npm run lint` — ESLint on all files
- `npm run format` — Prettier auto-format src files
- `npm run format:check` — Validate formatting without changes
- `npm run preview` — Preview production build locally

## Additional Documentation
- [`.claude/docs/architectural_patterns.md`](.claude/docs/architectural_patterns.md) — Recurring code patterns with file references; read before adding new features or components

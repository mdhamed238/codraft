See AGENTS.md for project instructions.
# CoDraft — Contexte projet

## Stack
- React 18 + Vite + TypeScript strict
- Tailwind CSS v4 (import via `@import "tailwindcss"`)
- Yjs (CRDT) + y-webrtc (P2P sync) + y-indexeddb (persistence locale)
- CodeMirror 6 + y-codemirror.next (binding Yjs ↔ CM6)
- remark + remark-html + DOMPurify (rendu Markdown)

## Architecture
```
src/
├── components/ui/    # Composants réutilisables (Avatar, Badge, Banner, Button, Modal, Toast)
├── hooks/
│   ├── useUser.ts    # Hook pour récupérer le user depuis IndexedDB
│   └── useYDoc.ts    # Hook Yjs : Y.Doc + WebRTC + IndexedDB + awareness + rôles
├── lib/
│   ├── markdown.ts   # renderMarkdown() + extractTitle()
│   ├── userStore.ts  # IndexedDB pour user (username, uuid)
│   ├── userColors.ts # 8 couleurs utilisateurs (CSS variables)
│   └── yjs.ts        # Helpers Yjs : createYDoc, providers, awareness, rôles, suppression
├── pages/
│   ├── DashboardPage.tsx
│   ├── EditorPage.tsx
│   └── WelcomePage.tsx
├── types/index.ts    # Role, UserAwareness, OwnerAwareness, CommentObject, DocumentMeta
└── App.tsx           # Router : / (dashboard), /doc/:roomId (éditeur)
```

## Conventions
- Alias `@/` pour `src/`
- ESLint + Prettier (format obligatoire avant commit)
- Pipeline CI/CD : lint → test → build → deploy (sur develop)
- Branches : `feat/<issue-id>` depuis `develop`, MR vers `develop`
- Base path : `/codraft/` (vite.config.ts `base` + BrowserRouter `basename`)

## Types importants (src/types/index.ts)
```typescript
type Role = "owner" | "editor" | "viewer";

interface UserAwareness {
  name: string;
  uuid: string;
  color: string;
  role: Role;
}

interface OwnerAwareness extends UserAwareness {
  accessToken: string | null;
  accessType: "view" | "edit";
}
```

## useYDoc hook (src/hooks/useYDoc.ts)
```typescript
function useYDoc(roomId: string, options: {
  isOwner: boolean;
  userName: string;
  userUUID: string;
  accessToken?: string | null;
  accessType?: "view" | "edit";
  peerToken?: string | null;
}): {
  ydoc: YDoc;
  provider: WebrtcProvider | null;
  isSynced: boolean;
  role: Role;
  peers: UserAwareness[];
}
```

## useUser hook (src/hooks/useUser.ts)
```typescript
function useUser(): {
  user: { username: string; uuid: string } | null;
  isLoading: boolean;
  saveUser: (username: string) => Promise<void>;
}
```

## Y.Doc structure
- `Y.Text("content")` → Markdown source
- `Y.Map("comments")` → commentaires
- `Y.Map("meta")` → métadonnées (flag `deleted`, etc.)

## Rôles et permissions
- **Owner** : peut tout faire (éditer, commenter, supprimer, partager)
- **Editor** : peut éditer et commenter
- **Viewer** : lecture seule, peut commenter, ne peut pas éditer

## Commandes
- `npm run dev` → dev server
- `npm run build` → tsc + vite build
- `npm run lint` → ESLint
- `npm run format` → Prettier write
- `npm run format:check` → Prettier check
- `npm run test` → Vitest

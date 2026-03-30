# Documentation Technique — CoDraft

## Table des matieres

1. [Introduction](#1-introduction)
2. [Stack technique](#2-stack-technique)
3. [Structure du projet](#3-structure-du-projet)
4. [Architecture globale](#4-architecture-globale)
5. [Authentification et gestion utilisateur](#5-authentification-et-gestion-utilisateur)
6. [Dashboard — Gestion des documents](#6-dashboard--gestion-des-documents)
7. [Editeur collaboratif](#7-editeur-collaboratif)
8. [Synchronisation temps reel — Yjs + WebRTC](#8-synchronisation-temps-reel--yjs--webrtc)
9. [Apercu Markdown](#9-apercu-markdown)
10. [Systeme de commentaires](#10-systeme-de-commentaires)
11. [Historique des versions](#11-historique-des-versions)
12. [Presence et Awareness](#12-presence-et-awareness)
13. [Controle d'acces et partage](#13-controle-dacces-et-partage)
14. [Export (Markdown, HTML, PDF)](#14-export-markdown-html-pdf)
15. [Support hors-ligne](#15-support-hors-ligne)
16. [Suppression et propagation P2P](#16-suppression-et-propagation-p2p)
17. [Stockage local — IndexedDB](#17-stockage-local--indexeddb)
18. [Composants UI](#18-composants-ui)
19. [Systeme de types TypeScript](#19-systeme-de-types-typescript)
20. [Configuration, CI/CD et deploiement](#20-configuration-cicd-et-deploiement)
21. [Flux de donnees complets](#21-flux-de-donnees-complets)

---

## 1. Introduction

CoDraft est un editeur collaboratif Markdown en temps reel, entierement pair-a-pair (P2P), sans serveur backend. Toutes les donnees restent dans le navigateur des utilisateurs. La synchronisation entre pairs se fait via WebRTC, et un serveur de signalisation (WebSocket) sert uniquement a etablir la connexion initiale entre les pairs — aucune donnee de document ne transite par ce serveur.

**Principes fondamentaux :**

- **Zero-knowledge** : aucun serveur ne stocke ni ne voit le contenu des documents
- **Offline-first** : les modifications sont persistees localement via IndexedDB et synchronisees automatiquement a la reconnexion
- **CRDT** : la resolution de conflits est automatique grace a Yjs (Conflict-free Replicated Data Type)
- **Sans compte** : l'utilisateur choisit un pseudo, un UUID est genere localement

---

## 2. Stack technique

| Couche | Technologie | Version | Role |
|--------|------------|---------|------|
| **Framework** | React | 19.2.4 | Interface utilisateur (hooks fonctionnels) |
| **Langage** | TypeScript | ~5.9.3 | Typage statique strict |
| **Build** | Vite | 8.0.1 | Bundling, HMR, dev server |
| **Styling** | Tailwind CSS | 4.2.2 | Classes utilitaires CSS |
| **Routing** | React Router DOM | 7.13.2 | Navigation SPA (`/welcome`, `/`, `/doc/:roomId`) |
| **Editeur** | CodeMirror | 6.0.2 | Editeur de code avec syntaxe Markdown |
| **CRDT** | Yjs | 13.6.30 | Structures de donnees reparties sans conflit |
| **P2P** | y-webrtc | 10.3.0 | Synchronisation pair-a-pair via WebRTC |
| **Persistence** | y-indexeddb | 9.0.12 | Sauvegarde locale du Y.Doc dans IndexedDB |
| **Binding editeur** | y-codemirror.next | 0.3.5 | Liaison entre CodeMirror 6 et Y.Text |
| **Markdown** | remark + remark-gfm + remark-html | 15/4/16 | Parsing et rendu Markdown → HTML |
| **Securite XSS** | DOMPurify | 3.3.3 | Nettoyage du HTML genere |
| **PDF** | html2pdf.js | 0.14.0 | Export PDF cote client |
| **Diff** | diff | 8.0.4 | Comparaison ligne par ligne de versions |
| **Icones** | lucide-react | 1.0.1 | Icones SVG (Trash, Users, Save, etc.) |
| **Polices** | Montserrat + JetBrains Mono | — | Google Fonts (sans-serif + monospace) |

**Scripts npm :**

```bash
npm run dev          # Serveur de developpement Vite (port 5173 par defaut)
npm run signaling    # Lance le serveur de signalisation y-webrtc (port 4444)
npm run build        # Compilation TypeScript + build Vite → dist/
npm run lint         # ESLint sur tout le projet
npm run test         # Tests via Vitest
npm run format       # Formattage Prettier
npm run format:check # Verification du formattage (CI)
npm run preview      # Apercu du build de production
```

---

## 3. Structure du projet

```
src/
├── App.tsx                         # Routeur React (routes protegees)
├── main.tsx                        # Point d'entree React DOM
├── index.css                       # Styles globaux + prose Markdown + print
├── globals.css                     # Variables CSS (:root) + highlights commentaires
│
├── pages/
│   ├── WelcomePage.tsx             # Page d'accueil (saisie du pseudo)
│   ├── DashboardPage.tsx           # Liste des documents, creation, suppression
│   └── EditorPage.tsx              # Editeur collaboratif (fichier principal ~700 lignes)
│
├── components/
│   ├── CommentPanel.tsx            # Panneau lateral des commentaires
│   ├── PresenceBar.tsx             # Barre des utilisateurs en ligne
│   ├── VersionHistoryPanel.tsx     # Panneau d'historique des versions
│   ├── VersionPreviewModal.tsx     # Modal d'apercu d'une version
│   ├── VersionDiffModal.tsx        # Modal de diff entre versions
│   └── ui/
│       ├── Button.tsx              # Bouton reutilisable (5 variantes)
│       ├── Badge.tsx               # Badge de role (Proprietaire/Editeur/Lecteur)
│       ├── Banner.tsx              # Bandeau de notification (6 variantes)
│       ├── Avatar.tsx              # Avatar utilisateur avec initiales
│       ├── Modal.tsx               # Dialogue modal generique
│       └── Toast.tsx               # Notification temporaire auto-dismiss
│
├── hooks/
│   ├── useYDoc.ts                  # Hook central : Y.Doc + providers + role
│   ├── usePresence.ts              # Suivi des utilisateurs en ligne
│   ├── useComments.ts              # CRUD commentaires dans Y.Map
│   ├── useVersionHistory.ts        # Snapshots, preview, rollback, diff
│   ├── useAutoSnapshot.ts          # Auto-sauvegarde toutes les 5 minutes
│   ├── useUser.ts                  # Profil utilisateur (pseudo + UUID)
│   ├── useNetworkStatus.ts         # Detection online/offline
│   └── useClickOutside.ts          # Detection clic hors d'un element
│
├── lib/
│   ├── yjs.ts                      # Fonctions Yjs : Y.Doc, providers, awareness, roles
│   ├── markdown.ts                 # Rendu Markdown → HTML (remark + DOMPurify)
│   ├── documentStore.ts            # IndexedDB : metadonnees documents
│   ├── userStore.ts                # IndexedDB : profil utilisateur + tokens
│   ├── versionStore.ts             # IndexedDB : snapshots de versions
│   ├── versionRestore.ts           # Restauration depuis snapshot Yjs
│   ├── versionCleanup.ts           # Nettoyage des versions (quota 50 max)
│   ├── export.ts                   # Export MD / HTML / PDF
│   ├── commentHighlights.ts        # Plugin CodeMirror : surlignage commentaires
│   ├── userColors.ts               # Palette de 8 couleurs utilisateur
│   ├── clipboard.ts                # Copie dans le presse-papiers
│   └── uuid.ts                     # Generation UUID v4
│
└── types/
    └── index.ts                    # Types partages (Role, TokenStatus, etc.)
```

---

## 4. Architecture globale

```
┌─────────────────────────────────────────────────────────────────┐
│                        Couche UI (React)                        │
│  WelcomePage → DashboardPage → EditorPage                       │
│  + CommentPanel, PresenceBar, VersionHistoryPanel               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                     Couche Hooks (React)                         │
│  useYDoc · usePresence · useComments · useVersionHistory         │
│  useAutoSnapshot · useUser · useNetworkStatus                    │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                     Couche Bibliotheques                         │
│  Yjs (CRDT)  ·  CodeMirror 6  ·  y-codemirror.next             │
│  remark (Markdown)  ·  DOMPurify  ·  html2pdf.js  ·  diff      │
└──────────┬───────────────────────────────────┬──────────────────┘
           │                                   │
┌──────────▼──────────┐             ┌──────────▼──────────────────┐
│   WebRTC Provider   │             │    IndexedDB Provider       │
│   + Awareness       │             │    (y-indexeddb)             │
└──────┬─────┬────────┘             └──────────┬──────────────────┘
       │     │                                 │
       │     │                      ┌──────────▼──────────────────┐
       │     │                      │    IndexedDB (local)        │
       │     │                      │    · Y.Doc par room         │
       │     │                      │    · codraft-docs           │
       │     │                      │    · codraft-user           │
       │     │                      │    · codraft-versions       │
       │     │                      └─────────────────────────────┘
       │     │
┌──────▼─┐ ┌▼────────────────┐
│Signaling│ │ Pairs (P2P)    │
│ Server  │ │ via WebRTC     │
│(WS only)│ │ (pas de serveur│
└─────────┘ │  pour les data)│
            └────────────────┘
```

**Flux de donnees principal :**

1. L'utilisateur tape dans CodeMirror
2. `y-codemirror.next` convertit les modifications en operations Yjs sur `Y.Text("content")`
3. Yjs encode les changements et les diffuse via le `WebrtcProvider` a tous les pairs connectes
4. En parallele, le `IndexeddbPersistence` sauvegarde l'etat du `Y.Doc` dans IndexedDB
5. Les pairs recoivent les updates, leur `Y.Doc` local est mis a jour automatiquement (CRDT)
6. Le contenu Markdown est rendu en HTML via `renderMarkdown()` dans le panneau d'apercu

---

## 5. Authentification et gestion utilisateur

### 5.1. Fonctionnement

CoDraft n'a **pas de systeme d'authentification classique** (pas de login/mot de passe, pas de serveur d'auth). L'utilisateur choisit simplement un pseudo, et un UUID v4 est genere cote client.

### 5.2. Page d'accueil — `src/pages/WelcomePage.tsx`

**Etapes :**

1. L'utilisateur arrive sur `/welcome`
2. Il saisit un pseudo dans un champ texte
3. **Validation** : le pseudo doit faire entre 3 et 20 caracteres
4. Au submit, `saveUser(username)` est appele :
   - Genere un UUID via `generateUUID()` (`src/lib/uuid.ts`)
   - Persiste `{ username, uuid }` dans IndexedDB (base `codraft-user`, cle `"current"`)
5. Redirection vers `/` (dashboard) ou vers la page d'origine si l'utilisateur avait ete redirige

### 5.3. Hook `useUser` — `src/hooks/useUser.ts`

```typescript
export function useUser(): {
  user: { username: string; uuid: string } | null;
  isLoading: boolean;
  saveUser: (username: string) => Promise<void>;
}
```

- Au montage, charge l'utilisateur depuis IndexedDB via `getUser()`
- Expose `isLoading` pour afficher un indicateur de chargement
- `saveUser()` genere un UUID, persiste dans IndexedDB, et met a jour le state

### 5.4. Protection des routes — `src/App.tsx`

```typescript
function RequireUser({ children }) {
  const { user, isLoading } = useUser();
  const location = useLocation();

  if (isLoading) return null; // Attente du chargement
  if (!user) return <Navigate to="/welcome" state={{ from: location }} replace />;
  return children;
}
```

Les routes `/` et `/doc/:roomId` sont protegees : si aucun utilisateur n'est enregistre dans IndexedDB, redirection vers `/welcome`.

### 5.5. Stockage — `src/lib/userStore.ts`

Base IndexedDB : `codraft-user`, store `"user"`.

| Cle | Contenu | Description |
|-----|---------|-------------|
| `"current"` | `{ username, uuid }` | Profil utilisateur |
| `"dataWarningShown"` | `true` | Indicateur que l'avertissement de persistence a ete montre |
| `"docAccess:{docId}"` | `{ accessToken, accessType }` | Token d'acces pour les documents partages |

**Fonctions exportees :**

- `getUser()` / `saveUser(username, uuid)` — profil utilisateur
- `getDataWarningShown()` / `setDataWarningShown()` — avertissement premiere utilisation
- `getDocumentAccess(docId)` / `saveDocumentAccess(docId, access)` / `deleteDocumentAccess(docId)` — tokens de partage

### 5.6. Generation d'UUID — `src/lib/uuid.ts`

```typescript
export function generateUUID(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID(); // API moderne
  }
  // Fallback : RFC 4122 v4 via Math.random()
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
```

Utilise `crypto.randomUUID()` si disponible (navigateurs modernes), sinon un fallback base sur `Math.random()`.

---

## 6. Dashboard — Gestion des documents

### 6.1. Page — `src/pages/DashboardPage.tsx`

Le dashboard est la page principale (`/`) qui affiche la liste des documents de l'utilisateur.

### 6.2. Chargement initial

A l'ouverture du dashboard, un `useEffect` execute :

1. **Charge la liste des documents** depuis IndexedDB via `getDocumentList()`
2. **Separe les documents actifs et supprimes** :
   - Documents actifs : `deletedAt` est `undefined`
   - Documents supprimes par le proprietaire : `deletedAt` est defini ET `isOwner === true`
3. **Synchronisation des suppressions** (documents dont on est proprietaire) :
   - Pour chaque document supprime par le proprietaire, ouvre une connexion Y.Doc + WebRTC pendant 400ms pour propager le flag `meta.deleted = true` aux pairs en ligne
   - Cela permet aux pairs qui sont en ligne de recevoir la notification de suppression
4. **Verification des documents partages** :
   - Pour chaque document partage (non proprietaire), charge le Y.Doc depuis IndexedDB
   - Verifie si `meta.deleted === true` (le proprietaire a supprime)
   - Si oui, marque le document avec `deletedAt` dans la liste locale
5. **Purge apres 7 jours** :
   - Les documents avec `deletedAt` > 7 jours sont definitivement supprimes de IndexedDB
   - Utilise `purgeLocalDocument(roomId)` pour supprimer la base Y.Doc correspondante
   - Utilise `deleteVersionsByDoc(docId)` pour supprimer l'historique des versions
   - Utilise `deleteDocumentRecord(docId)` pour supprimer les metadonnees

### 6.3. Creation d'un document

```typescript
async function handleCreate() {
  const doc: DocRecord = {
    id: generateUUID(),
    title: newTitle || "Document sans titre",
    isOwner: true,
    role: "owner",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await saveDocument(doc);
  navigate(`/doc/${doc.id}`);
}
```

- Genere un UUID comme identifiant de room
- Persiste les metadonnees dans IndexedDB
- Navigue vers l'editeur `/doc/{id}`

### 6.4. Suppression d'un document

**Si proprietaire :**

1. Ouvre un modal de confirmation
2. Marque le document comme supprime : `saveDocument({ ...doc, deletedAt: Date.now() })`
3. Appelle `deleteDocument(roomId)` qui :
   - Ouvre le Y.Doc depuis IndexedDB
   - Met `meta.deleted = true`
   - Ouvre une connexion WebRTC pendant 400ms pour propager aux pairs
   - Ferme la connexion
4. Le document reste dans IndexedDB pendant 7 jours pour permettre la propagation

**Si non-proprietaire (quitter) :**

1. Appelle `purgeLocalDocument(roomId)` pour supprimer le Y.Doc local
2. Appelle `deleteVersionsByDoc(docId)` pour supprimer les versions
3. Appelle `deleteDocumentAccess(docId)` pour supprimer le token d'acces
4. Appelle `deleteDocumentRecord(docId)` pour supprimer les metadonnees

### 6.5. Affichage

- **Recherche** : filtre les documents par titre (case-insensitive)
- **Tri** : par date de mise a jour decroissante (le plus recent en premier)
- **Carte de document** : titre, role (badge colore), derniere MAJ (format relatif), nombre de participants, bouton supprimer/quitter
- **Avertissement** : a la premiere utilisation, un bandeau informe que les donnees sont locales au navigateur

### 6.6. Format temporel — `timeAgo()`

```typescript
function timeAgo(ms: number): string {
  const seconds = Math.floor((Date.now() - ms) / 1000);
  if (seconds < 60) return "a l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${days} jour${days > 1 ? "s" : ""}`;
}
```

### 6.7. Stockage des metadonnees — `src/lib/documentStore.ts`

Base IndexedDB : `codraft-docs`, store `"docs"`.

```typescript
interface DocRecord {
  id: string;            // UUID du document = roomId
  title: string;         // Titre affiche
  isOwner: boolean;      // True si l'utilisateur est proprietaire
  role: Role;            // "owner" | "editor" | "viewer"
  createdAt: number;     // Timestamp de creation
  updatedAt: number;     // Timestamp de derniere MAJ
  participants?: string[]; // Noms des participants accumules
  deletedAt?: number;    // Timestamp de suppression (soft delete)
}
```

**Fonctions :**

- `getDocumentList()` — retourne tous les documents tries par `updatedAt` decroissant
- `getDocument(id)` — retourne un document par ID
- `saveDocument(doc)` — cree ou met a jour un document
- `deleteDocumentRecord(id)` — supprime definitivement de IndexedDB

---

## 7. Editeur collaboratif

### 7.1. Page — `src/pages/EditorPage.tsx`

C'est le fichier le plus complexe du projet (~700 lignes). Il orchestre toutes les fonctionnalites : editeur, preview, commentaires, versions, partage, presence.

### 7.2. Parametres de route

- **URL** : `/doc/:roomId`
- **Hash optionnel** : `#room={roomId}&token={accessToken}` — utilise pour les liens de partage

La fonction `parsePeerTokenFromHash()` extrait le token du hash de l'URL :

```typescript
function parsePeerTokenFromHash(): string | null {
  const hash = window.location.hash.slice(1); // Enleve le #
  const params = new URLSearchParams(hash);
  return params.get("token");
}
```

### 7.3. Initialisation du Y.Doc — Hook `useYDoc`

Le hook `useYDoc` (`src/hooks/useYDoc.ts`) est le coeur de la synchronisation. Il :

1. **Cree le Y.Doc** via `createYDoc()` → `new Y.Doc({ gc: false })`
   - `gc: false` desactive le garbage collector de Yjs pour conserver l'historique complet (necessaire pour les snapshots)

2. **Cree le IndexedDB provider** via `createIndexedDBProvider(doc, roomId)`
   - Persiste le Y.Doc dans une base IndexedDB nommee `{roomId}`
   - Emet l'evenement `"synced"` quand les donnees locales sont chargees

3. **Cree le WebRTC provider** via `createWebRTCProvider(doc, roomId)`
   - Connecte le Y.Doc au reseau P2P via le serveur de signalisation
   - Utilise `provider.awareness` pour la presence et les curseurs

4. **Configure l'awareness** :
   - **Proprietaire** : `setOwnerAwareness(provider, user, accessToken, accessType)`
   - **Pair** : `setPeerAwareness(provider, user, role)`

5. **Resout le role du pair** via `resolveRole(provider, peerToken)`

**Retourne :**
```typescript
{
  ydoc: Y.Doc;                    // Document Yjs
  provider: WebrtcProvider;       // Provider WebRTC (contient awareness)
  isSynced: boolean;              // True quand IndexedDB est synchronise
  role: Role;                     // "owner" | "editor" | "viewer"
  tokenStatus: TokenStatus;       // "pending" | "valid" | "invalid-token" | "owner-absent"
}
```

### 7.4. Configuration de CodeMirror

L'editeur est initialise dans un `useEffect` :

```typescript
const view = new EditorView({
  state: EditorState.create({
    doc: ytext.toString(),
    extensions: [
      basicSetup,                              // Raccourcis clavier, numeros de ligne, etc.
      markdown(),                              // Coloration syntaxique Markdown (GFM)
      keymap.of([indentWithTab]),              // Tab pour indenter
      closeBrackets(),                         // Fermeture auto des parentheses/crochets
      yCollab(ytext, provider.awareness),      // Liaison Yjs ↔ CodeMirror
      EditorView.editable.of(!isReadonly),     // Mode lecture seule pour les viewers
      commentsFacet.of(comments),             // Donnees des commentaires pour le surlignage
      focusedCommentField,                     // Suivi du commentaire actif
      highlightPlugin,                         // Plugin de decoration des commentaires
      commentClickHandler(onClickCommentRange), // Gestion du clic sur un commentaire
      EditorView.updateListener.of(update => { // Ecoute des changements de selection
        // Met a jour la selection pour le bouton "Ajouter un commentaire"
      }),
      EditorView.theme({                       // Theme personnalise
        "&": { height: "100%" },
        ".cm-scroller": { overflow: "auto" },
        ".cm-content": {
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: "14px",
          padding: "16px"
        },
        ".cm-gutters": { backgroundColor: "transparent", borderRight: "none" },
      }),
    ],
  }),
  parent: editorEl, // Element DOM conteneur
});
```

**Extensions cles :**

- `yCollab(ytext, provider.awareness)` : c'est le pont entre CodeMirror et Yjs. Chaque frappe dans l'editeur est convertie en operation Yjs, et chaque update Yjs distant est applique dans l'editeur. Les curseurs distants sont affiches automatiquement via `awareness`.
- `commentsFacet` : facet CodeMirror qui contient la liste des commentaires actifs. Le `highlightPlugin` lit cette facet pour creer des decorations (surlignage jaune).
- `EditorView.editable.of(!isReadonly)` : desactive l'edition pour les viewers.

### 7.5. Layout de l'editeur

```
┌─────────────────────────────────────────────────────────────────────┐
│ Header : ◄ Titre  │ Synchro │ Partager │ Supprimer │ Sauvegarder  │
│                    │         │ Export   │ Commentaires │ Presence   │
├─────────────────────────────────────────────────────────────────────┤
│ Banners : Hors-ligne / Supprime / Synchronise / Token invalide     │
├──────────────────┬────────────────────┬─────────────────────────────┤
│                  │                    │ Panneau droit               │
│   Editeur        │  Apercu Markdown   │ (Commentaires OU Versions)  │
│   CodeMirror     │  HTML rendu        │                             │
│                  │                    │                             │
│                  │                    │                             │
├──────────────────┴────────────────────┴─────────────────────────────┤
│ Barre de statut : Nombre de mots                                    │
└─────────────────────────────────────────────────────────────────────┘
```

- L'editeur et l'apercu occupent chacun ~50% quand le panneau lateral est ferme, ou ~33% chacun quand le panneau est ouvert
- Le panneau droit peut afficher soit les commentaires (`CommentPanel`), soit l'historique des versions (`VersionHistoryPanel`)

### 7.6. Observation du contenu

```typescript
useEffect(() => {
  const ytext = ydoc.getText("content");
  const update = () => {
    setContent(ytext.toString());
    setHtml(renderMarkdown(ytext.toString()));
    setTitle(extractTitle(ytext.toString()));
  };
  ytext.observe(update);
  update(); // Appel initial
  return () => ytext.unobserve(update);
}, [ydoc]);
```

A chaque modification du `Y.Text` (locale ou distante), le contenu brut, le HTML et le titre sont mis a jour.

### 7.7. Detection des modifications non sauvegardees

```typescript
useEffect(() => {
  const handler = (e: BeforeUnloadEvent) => {
    if (content !== contentAtLoadRef.current) {
      e.preventDefault(); // Affiche le dialogue natif du navigateur
    }
  };
  window.addEventListener("beforeunload", handler);
  return () => window.removeEventListener("beforeunload", handler);
}, [content]);
```

Si l'utilisateur tente de quitter la page avec des modifications non sauvegardees en version, un modal personnalise s'affiche proposant de sauvegarder une version avant de partir.

---

## 8. Synchronisation temps reel — Yjs + WebRTC

### 8.1. Qu'est-ce que Yjs ?

Yjs est une bibliotheque CRDT (Conflict-free Replicated Data Type) qui permet la synchronisation collaborative sans serveur central. Chaque pair maintient une copie locale du document, et les modifications sont mergees automatiquement sans conflit.

### 8.2. Structure du Y.Doc

Le `Y.Doc` de CoDraft contient trois types partages :

| Nom | Type Yjs | Acces | Contenu |
|-----|----------|-------|---------|
| `"content"` | `Y.Text` | `doc.getText("content")` | Contenu Markdown du document |
| `"comments"` | `Y.Map<unknown>` | `doc.getMap("comments")` | Commentaires (cle = UUID, valeur = JSON) |
| `"meta"` | `Y.Map<unknown>` | `doc.getMap("meta")` | Metadonnees (ex: `deleted: true`) |

**Code source** — `src/lib/yjs.ts` :

```typescript
export function createYDoc(): Y.Doc {
  return new Y.Doc({ gc: false }); // gc: false pour les snapshots
}

export function getContent(doc: Y.Doc): Y.Text {
  return doc.getText("content");
}

export function getComments(doc: Y.Doc): Y.Map<unknown> {
  return doc.getMap("comments");
}

export function getMeta(doc: Y.Doc): Y.Map<unknown> {
  return doc.getMap("meta");
}
```

### 8.3. WebRTC Provider

```typescript
const SIGNALING_SERVERS = [
  import.meta.env.VITE_SIGNALING_URL || "ws://192.168.166.84/codraft/ws/",
];

export function createWebRTCProvider(doc: Y.Doc, roomId: string): WebrtcProvider {
  return new WebrtcProvider(roomId, doc, {
    signaling: SIGNALING_SERVERS,
  });
}
```

**Fonctionnement :**

1. Le `WebrtcProvider` se connecte au serveur de signalisation via WebSocket
2. Le serveur de signalisation facilite la decouverte des pairs dans la meme room
3. Une connexion WebRTC directe est etablie entre chaque paire de pairs
4. Les updates Yjs transitent directement entre pairs (P2P), **sans passer par le serveur**
5. Le serveur de signalisation ne voit jamais le contenu du document

**Serveur de signalisation :**

- Utilise le serveur integre a `y-webrtc` : `node node_modules/y-webrtc/bin/server.js`
- Port par defaut en dev : 4444
- En production : `ws://192.168.166.84/codraft/ws/` (derriere un reverse proxy)

### 8.4. IndexedDB Provider

```typescript
export function createIndexedDBProvider(doc: Y.Doc, roomId: string): IndexeddbPersistence {
  return new IndexeddbPersistence(roomId, doc);
}
```

- Chaque room a sa propre base IndexedDB nommee `{roomId}`
- Sauvegarde automatique de toutes les modifications du Y.Doc
- Au rechargement de la page, les donnees sont restaurees depuis IndexedDB avant la connexion WebRTC
- Permet le travail hors-ligne : les modifications sont sauvegardees localement et synchronisees a la reconnexion

### 8.5. Cycle de vie dans `useYDoc`

```
1. createYDoc()                    → Y.Doc cree en memoire
2. createIndexedDBProvider()       → Charge l'etat depuis IndexedDB
3. persistence.on("synced")        → Marque isSynced = true
4. createWebRTCProvider()          → Connexion P2P via signaling
5. setOwnerAwareness/setPeerAwareness → Broadcast de l'identite
6. resolveRole()                   → Validation du token pour les pairs
7. cleanup()                       → Destruction des providers au demontage
```

---

## 9. Apercu Markdown

### 9.1. Pipeline de rendu — `src/lib/markdown.ts`

```typescript
import { remark } from "remark";
import remarkGfm from "remark-gfm";
import remarkHtml from "remark-html";
import DOMPurify from "dompurify";

const processor = remark().use(remarkGfm).use(remarkHtml, { sanitize: false });

export function renderMarkdown(source: string): string {
  const raw = processor.processSync(source).toString();
  return DOMPurify.sanitize(raw);
}
```

**Etapes :**

1. `remark` parse le Markdown en AST (Abstract Syntax Tree)
2. `remark-gfm` ajoute le support du GitHub Flavored Markdown :
   - Tableaux
   - Barrer (`~~texte~~`)
   - Listes de taches (`- [x] fait`)
   - Liens automatiques
3. `remark-html` convertit l'AST en HTML
4. `DOMPurify.sanitize()` nettoie le HTML pour prevenir les attaques XSS

### 9.2. Extraction du titre

```typescript
export function extractTitle(source: string): string {
  const match = source.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : "Document sans titre";
}
```

Cherche le premier `# Titre` au debut d'une ligne et retourne le texte. Utilise pour afficher le titre dans le header et dans la liste du dashboard.

### 9.3. Styles de l'apercu — `src/index.css`

L'apercu utilise la classe `.prose` avec des styles personnalises pour :
- Titres (h1-h6) avec tailles proportionnelles
- Paragraphes avec marges
- Listes ordonnees et non-ordonnees
- Code inline avec fond gris clair et police JetBrains Mono
- Blocs de code avec bordure et fond
- Citations avec bordure bleue a gauche et italique
- Tableaux avec alternance de couleurs de lignes
- Liens en bleu accent
- Trait horizontal
- Texte barre en gris

---

## 10. Systeme de commentaires

### 10.1. Concept

Les commentaires sont ancres a des plages de texte dans le document. Quand le texte est modifie autour d'un commentaire, les ancres se deplacent automatiquement grace aux **positions relatives** de Yjs.

### 10.2. Stockage dans Y.Map

Les commentaires sont stockes dans `Y.Map("comments")` du Y.Doc. Chaque commentaire est une entree cle-valeur :

- **Cle** : UUID du commentaire
- **Valeur** : JSON stringifie d'un objet `StoredComment`

```typescript
interface StoredComment {
  id: string;                // UUID
  authorName: string;        // Pseudo de l'auteur
  authorUUID: string;        // UUID de l'auteur
  anchorStartRel: unknown;   // Position relative de debut (JSON encode)
  anchorEndRel: unknown;     // Position relative de fin (JSON encode)
  text: string;              // Texte du commentaire
  quotedText?: string;       // Texte cite du document
  createdAt: number;         // Timestamp
  isResolved: boolean;       // True si resolu
}
```

### 10.3. Positions relatives

Les positions relatives de Yjs sont un mecanisme qui permet de suivre un point dans un `Y.Text` meme quand le texte est modifie avant ou apres ce point.

**Creation :**
```typescript
const startRel = Y.createRelativePositionFromTypeIndex(ytext, selection.from);
const endRel = Y.createRelativePositionFromTypeIndex(ytext, selection.to);
```

**Serialisation (pour stockage dans Y.Map) :**
```typescript
const startJson = Y.relativePositionToJSON(startRel);
const endJson = Y.relativePositionToJSON(endRel);
```

**Conversion en position absolue (pour l'affichage) :**
```typescript
function toAbsolute(doc: Y.Doc, relJson: unknown): number | null {
  const rel = Y.createRelativePositionFromJSON(relJson);
  const abs = Y.createAbsolutePositionFromRelativePosition(rel, doc);
  return abs?.index ?? null;
}
```

### 10.4. Hook `useComments` — `src/hooks/useComments.ts`

```typescript
export function useComments(ydoc: Y.Doc): {
  comments: CommentObject[];
  addComment: (author, anchorStart, anchorEnd, text, quotedText) => void;
  deleteComment: (id: string) => void;
  toggleResolved: (id: string) => void;
}
```

**`buildComments(doc)` :**

1. Recupere toutes les entrees de `Y.Map("comments")`
2. Pour chaque commentaire, convertit les positions relatives en positions absolues
3. Supprime automatiquement les commentaires dont `anchorStart === anchorEnd` (texte supprime)
4. Retourne un tableau de `CommentObject[]` trie par `createdAt`

**`addComment()` :**

1. Genere un UUID pour le commentaire
2. Cree les positions relatives depuis les index de selection
3. Stringifie et stocke dans la Y.Map
4. La modification se propage automatiquement a tous les pairs

**`deleteComment(id)` :**

Supprime l'entree de la Y.Map. Propagation automatique.

**`toggleResolved(id)` :**

Charge le commentaire, inverse `isResolved`, re-stringifie et re-stocke.

### 10.5. Plugin de surlignage — `src/lib/commentHighlights.ts`

Ce module cree un plugin CodeMirror qui surligne visuellement les plages de texte commentees.

**Elements :**

1. **`commentsFacet`** : un Facet CodeMirror qui contient la liste des commentaires. Mis a jour quand la liste change.

2. **`focusedCommentField`** : un StateField qui track le commentaire actuellement selectionne (pour le surlignage actif).

3. **`highlightPlugin`** : un ViewPlugin qui :
   - Lit les commentaires depuis la facet
   - Filtre les commentaires non resolus avec des ancres valides
   - Cree des decorations `Decoration.mark()` avec les classes CSS :
     - `.cm-comment-highlight` : fond jaune transparent (30% opacite)
     - `.cm-comment-highlight-active` : fond jaune plus opaque (60%)

4. **`commentClickHandler(callback)`** : un handler d'evenement DOM qui :
   - Detecte les clics dans l'editeur
   - Determine la position du curseur via `view.posAtCoords()`
   - Cherche si un commentaire non resolu couvre cette position
   - Appelle le callback avec l'ID du commentaire

### 10.6. Panneau des commentaires — `src/components/CommentPanel.tsx`

**Fonctionnalites :**

- Affiche les commentaires actifs en premier, puis les resolus dans une section depliable
- Chaque commentaire affiche :
  - Avatar de l'auteur (initiales colorees)
  - Nom de l'auteur
  - Temps relatif ("il y a 5 min")
  - Texte cite du document (en gris)
  - Texte du commentaire
  - Boutons d'action : Supprimer (auteur ou proprietaire), Resoudre/Rouvrir (non-viewer ou auteur)
- Clic sur un commentaire → fait defiler l'editeur vers la plage ancree et surligne pendant 3 secondes
- Le commentaire avec focus (clique depuis l'editeur) est mis en evidence et scroll dans la vue

### 10.7. Workflow complet

```
1. L'utilisateur selectionne du texte dans CodeMirror
2. Un bouton flottant "Ajouter un commentaire" apparait
3. Clic → modal s'ouvre avec le texte cite et un champ de saisie
4. Submit → addComment() cree le commentaire dans Y.Map avec positions relatives
5. Le surlignage jaune apparait dans l'editeur (highlightPlugin)
6. Le commentaire apparait dans le CommentPanel
7. Tous les pairs voient le commentaire en temps reel (via sync Y.Map)
8. Clic sur le commentaire dans le panneau → scroll + highlight 3s dans l'editeur
9. Clic sur le surlignage dans l'editeur → ouvre le panneau et scroll au commentaire
10. Resolution → isResolved = true, le surlignage disparait, le commentaire passe en section "Resolus"
```

---

## 11. Historique des versions

### 11.1. Concept

CoDraft permet de creer des snapshots (instantanes) du document. Ces snapshots sont des captures de l'etat complet du Y.Doc a un moment donne, stockes dans IndexedDB. Ils permettent de previsualiser, comparer (diff) et restaurer des versions anterieures.

### 11.2. Types de versions

- **Auto** : creee automatiquement toutes les 5 minutes si le contenu a change
- **Manual** : creee par l'utilisateur via le bouton "Sauvegarder une version"

### 11.3. Stockage — `src/lib/versionStore.ts`

Base IndexedDB : `codraft-versions`, store `"versions"`, index sur `"docId"`.

```typescript
interface VersionRecord {
  id: string;                 // UUID de la version
  docId: string;              // ID du document
  label: string;              // Nom de la version (ex: "Auto-save — 14:30")
  createdAt: number;          // Timestamp
  createdBy: string;          // Pseudo de l'auteur
  type: "auto" | "manual";   // Type de version
  snapshotData: Uint8Array;   // Snapshot Yjs encode
  contentPreview: string;     // Apercu du contenu (~200 premiers caracteres)
}
```

**Fonctions :**

- `getVersionsByDoc(docId)` — toutes les versions d'un document (triees par date decroissante)
- `getVersion(id)` — une version specifique
- `saveVersion(record)` — sauvegarder une version
- `deleteVersion(id)` — supprimer une version
- `deleteVersionsByDoc(docId)` — supprimer toutes les versions d'un document
- `countVersionsByDoc(docId)` — compter les versions

### 11.4. Creation d'un snapshot

```typescript
const snapshot = Y.snapshot(ydoc);              // Capture l'etat actuel
const snapshotData = Y.encodeSnapshot(snapshot); // Encode en Uint8Array
```

L'`Uint8Array` est stocke dans IndexedDB. C'est une representation compacte et binaire de l'etat du document.

### 11.5. Auto-snapshot — `src/hooks/useAutoSnapshot.ts`

```typescript
export function useAutoSnapshot(
  ydoc: Y.Doc | null,
  docId: string,
  userName: string,
  enabled: boolean // false pour les viewers
)
```

- Interval de 5 minutes (`AUTO_SAVE_INTERVAL = 5 * 60 * 1000`)
- Compare le contenu actuel avec le dernier contenu capture (`lastContentRef`)
- Si le contenu a change et n'est pas vide → cree un snapshot
- Label : `"Auto-save — {heure}"`
- Appelle `enforceVersionLimit(docId)` apres chaque sauvegarde

### 11.6. Quota de versions — `src/lib/versionCleanup.ts`

```typescript
const MAX_VERSIONS_PER_DOC = 50;   // Maximum total
const MAX_AUTO_VERSIONS = 40;       // Maximum auto (preserve au moins 10 manuelles)

export async function enforceVersionLimit(docId: string): Promise<void>
```

**Algorithme :**

1. Charge toutes les versions du document
2. Si <= 50, ne fait rien
3. Sinon, separe en auto et manuelles
4. Calcule le surplus : `max(auto - 40, total - 50)`
5. Supprime les plus anciennes versions auto en priorite
6. Preserve toutes les versions manuelles si possible

### 11.7. Preview d'une version — `src/lib/versionRestore.ts`

```typescript
export function getContentFromSnapshot(liveDoc: Y.Doc, snapshotData: Uint8Array): string {
  const snapshot = Y.decodeSnapshot(snapshotData);
  const tempDoc = Y.createDocFromSnapshot(liveDoc, snapshot);
  const content = tempDoc.getText("content").toString();
  tempDoc.destroy();
  return content;
}
```

Cree un Y.Doc temporaire depuis le snapshot pour extraire le contenu, sans modifier le document live.

### 11.8. Restauration d'une version

```typescript
export function restoreVersion(doc: Y.Doc, snapshotData: Uint8Array): void {
  const oldContent = getContentFromSnapshot(doc, snapshotData);
  const ytext = getContent(doc);
  doc.transact(() => {
    ytext.delete(0, ytext.length);    // Vide le contenu actuel
    ytext.insert(0, oldContent);      // Insere le contenu de la version
  });
}
```

**Important** : avant la restauration, un snapshot de l'etat actuel est cree automatiquement (pour pouvoir revenir en arriere si besoin).

### 11.9. Diff entre versions — `src/components/VersionDiffModal.tsx`

Utilise la librairie `diff` pour comparer ligne par ligne :

```typescript
import { diffLines } from "diff";

const changes = diffLines(oldContent, newContent);
// Chaque change: { value, added?, removed? }
```

Affichage avec code couleur :
- Vert (`+`) : lignes ajoutees
- Rouge (`-`) : lignes supprimees
- Gris : lignes inchangees

### 11.10. Hook `useVersionHistory` — `src/hooks/useVersionHistory.ts`

```typescript
export function useVersionHistory(ydoc, docId, userName): {
  versions: VersionRecord[];
  loading: boolean;
  refresh: () => Promise<void>;
  createManualVersion: (label: string) => Promise<void>;
  deleteVersion: (id: string) => Promise<void>;
  previewVersion: (version: VersionRecord) => string | null;
  rollback: (version: VersionRecord) => Promise<void>;
}
```

### 11.11. Panneau d'historique — `src/components/VersionHistoryPanel.tsx`

Affiche la liste des versions avec :
- Label et type (badge "Auto" ou "Manuel")
- Auteur et timestamp
- Apercu du contenu (premiers caracteres)
- Actions : Apercu (oeil), Diff (comparer), Restaurer (rotation), Supprimer (poubelle)
- Modals de confirmation pour la restauration et la suppression

---

## 12. Presence et Awareness

### 12.1. Qu'est-ce que l'Awareness ?

L'Awareness est un protocole de Yjs qui permet de partager des donnees ephemeres entre pairs (qui ne sont pas persistees dans le Y.Doc). C'est utilise pour :
- Les positions de curseur
- La presence des utilisateurs (en ligne / deconnecte)
- Les roles et tokens d'acces

### 12.2. Etat local de l'Awareness

**Pour un proprietaire :**
```typescript
provider.awareness.setLocalState({
  name: user.username,
  uuid: user.uuid,
  color: "var(--color-user-3)",           // Variable CSS
  role: "owner",
  accessToken: "uuid-du-token",           // Token de partage
  accessType: "edit",                      // Type d'acces partage
  user: {
    name: user.username,
    color: "#16a34a",                      // Couleur hex pour curseur
    colorLight: "#16a34a33",               // Couleur avec transparence
  },
});
```

**Pour un pair :**
```typescript
provider.awareness.setLocalState({
  name: user.username,
  uuid: user.uuid,
  color: "var(--color-user-1)",
  role: "editor", // ou "viewer"
  user: {
    name: user.username,
    color: "#2563eb",
    colorLight: "#2563eb33",
  },
});
```

### 12.3. Attribution des couleurs — `src/lib/userColors.ts`

Chaque utilisateur recoit une couleur deterministe basee sur un hash de son UUID :

```typescript
export function hashUUID(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i++) {
    hash = ((hash << 5) - hash + uuid.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function colorFromUUID(uuid: string): string {
  return getUserColor(hashUUID(uuid));  // "var(--color-user-N)"
}

export function hexColorFromUUID(uuid: string): string {
  return getUserColorHex(hashUUID(uuid));  // "#xxxxxx"
}
```

Palette de 8 couleurs :
1. `#2563eb` — Bleu
2. `#d97706` — Orange
3. `#16a34a` — Vert
4. `#dc2626` — Rouge
5. `#7c3aed` — Violet
6. `#0891b2` — Cyan
7. `#be185d` — Rose
8. `#065f46` — Vert fonce

### 12.4. Curseurs distants

Les curseurs des autres utilisateurs sont affiches dans CodeMirror grace a `yCollab(ytext, provider.awareness)`. L'extension `y-codemirror.next` :

- Lit les positions de curseur depuis l'awareness de chaque pair
- Cree des decorations CodeMirror pour les selections et curseurs distants
- Utilise les couleurs definies dans `user.color` et `user.colorLight`

**Styles CSS** (`src/index.css`) :
```css
.cm-ySelectionInfo { opacity: 1 !important; }  /* Toujours afficher le label du curseur */
.cm-ySelection { opacity: 0.3; }               /* Selection distante semi-transparente */
```

**Pour les viewers** : le curseur est supprime de l'awareness pour ne pas polluer l'affichage (le viewer ne peut pas editer).

### 12.5. Hook `usePresence` — `src/hooks/usePresence.ts`

```typescript
export function usePresence(provider: WebrtcProvider | null): PresenceUser[]
```

**Fonctionnement :**

1. Ecoute les evenements `"change"` de `provider.awareness`
2. Pour chaque pair present dans l'awareness, extrait l'etat local
3. Marque les pairs comme "online"
4. Quand un pair disparait de l'awareness, le marque "disconnected" avec un timer de 10s
5. Apres 10s, le pair est retire de la liste
6. **Deduplication par UUID** : un meme utilisateur avec plusieurs onglets apparait une seule fois (status "online" prioritaire)
7. Tri alphabetique par nom (locale "fr")

### 12.6. Composant PresenceBar — `src/components/PresenceBar.tsx`

- Bouton avec icone Users et compteur de pairs en ligne
- Dropdown au clic : liste des utilisateurs avec avatar, nom et badge de role
- Fermeture au clic exterieur ou touche Escape

---

## 13. Controle d'acces et partage

### 13.1. Modele de roles

| Role | Droits |
|------|--------|
| **owner** (Proprietaire) | Edition, suppression, partage, gestion des versions, commentaires |
| **editor** (Editeur) | Edition, commentaires, versions. Pas de suppression ni partage |
| **viewer** (Lecteur) | Lecture seule, commentaires (creation/lecture). Pas d'edition |

### 13.2. Mecanisme de partage

1. Le proprietaire ouvre le modal "Partager"
2. Un `accessToken` (UUID) est genere et stocke dans l'awareness du proprietaire
3. Le proprietaire choisit un `accessType` : `"edit"` ou `"view"`
4. Un lien est genere : `https://host/codraft/doc/{roomId}#room={roomId}&token={accessToken}`
5. Le proprietaire copie le lien et l'envoie au pair

### 13.3. Validation du token — `resolveRole()`

Quand un pair ouvre un lien de partage :

```typescript
export function resolveRole(
  provider: WebrtcProvider,
  peerToken: string
): ResolveRoleResult
```

**Algorithme :**

1. Parcourt tous les etats d'awareness
2. **Si le proprietaire est en ligne** :
   - Compare `peerToken` avec `owner.accessToken`
   - Si match → retourne `{ status: "valid", role: accessType === "edit" ? "editor" : "viewer" }`
   - Sinon → retourne `{ status: "invalid-token" }`
3. **Si le proprietaire est hors-ligne** :
   - Cherche un pair valide qui relaye le token
   - Si trouve → retourne `{ status: "valid", role: relay.role }`
   - Sinon → retourne `{ status: "owner-absent" }`

### 13.4. Persistance du token

Quand un pair est valide :

1. Le token est sauvegarde dans IndexedDB via `saveDocumentAccess(docId, { accessToken, accessType })`
2. Lors de visites futures, le token est charge depuis IndexedDB (pas besoin du lien a chaque fois)
3. Le role est aussi sauvegarde dans le `DocRecord` du dashboard

### 13.5. Revocation

Le proprietaire peut revoquer un lien en generant un nouveau `accessToken` (bouton "Revoquer" dans le modal). L'ancien token devient invalide immediatement pour les nouveaux pairs.

### 13.6. Statuts du token

| Statut | Signification | Affichage |
|--------|---------------|-----------|
| `pending` | En attente de validation | Indicateur de chargement |
| `valid` | Token valide, acces accorde | Normal |
| `invalid-token` | Token invalide ou revoque | Banniere rouge |
| `owner-absent` | Proprietaire hors-ligne, impossible de valider | Banniere jaune |

---

## 14. Export (Markdown, HTML, PDF)

### 14.1. Module — `src/lib/export.ts`

### 14.2. Export Markdown

```typescript
export function exportMarkdown(content: string, title: string): void {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  triggerDownload(blob, sanitizeFilename(title) + ".md");
}
```

Telecharge le contenu brut Markdown tel quel.

### 14.3. Export HTML

```typescript
export function exportHtml(html: string, title: string): void {
  const doc = buildHtmlDocument(html, title);
  const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
  triggerDownload(blob, sanitizeFilename(title) + ".html");
}
```

`buildHtmlDocument()` cree un document HTML5 complet avec :
- `<meta charset="UTF-8">`
- Styles CSS embarques (identiques au `.prose` de l'apercu)
- Police Segoe UI + JetBrains Mono
- Largeur max 800px, centre
- Styles pour titres, code, tableaux, citations, liens

### 14.4. Export PDF

```typescript
export async function exportPdf(html: string, title: string): Promise<void> {
  const html2pdf = (await import("html2pdf.js")).default; // Import dynamique
  const doc = buildHtmlDocument(html, title);
  html2pdf()
    .set({
      margin: 10,                    // Marges en mm
      filename: sanitizeFilename(title) + ".pdf",
      html2canvas: { scale: 2 },    // Haute resolution
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    })
    .from(doc)
    .save();
}
```

- `html2pdf.js` est importe dynamiquement (lazy loading) pour ne pas alourdir le bundle initial
- Utilise `html2canvas` pour capturer le HTML en canvas, puis `jsPDF` pour le convertir en PDF
- Format A4 portrait avec marges de 10mm

### 14.5. Fonctions utilitaires

- `triggerDownload(blob, filename)` : cree un `<a>` temporaire avec `URL.createObjectURL()`, declenche le telechargement, puis revoque l'URL
- `sanitizeFilename(name)` : remplace les caracteres speciaux par `_`, fallback sur `"document"` si vide
- `escapeHtml(str)` : echappe `&`, `<`, `>`, `"` pour l'insertion dans le HTML

---

## 15. Support hors-ligne

### 15.1. Detection — `src/hooks/useNetworkStatus.ts`

```typescript
export function useNetworkStatus(): boolean {
  return useSyncExternalStore(
    (callback) => {
      window.addEventListener("online", callback);
      window.addEventListener("offline", callback);
      return () => {
        window.removeEventListener("online", callback);
        window.removeEventListener("offline", callback);
      };
    },
    () => navigator.onLine,
    () => true // Fallback SSR
  );
}
```

### 15.2. Comportement hors-ligne

- **Edition** : l'utilisateur peut continuer a editer normalement
- **Persistence** : toutes les modifications sont sauvegardees dans IndexedDB via `y-indexeddb`
- **Banniere** : un bandeau jaune "Connexion perdue — les modifications sont sauvegardees localement" s'affiche
- **Reconnexion** : a la reconnexion, le `WebrtcProvider` synchronise automatiquement les changements avec les pairs en ligne
- **Toast** : "Connexion retablie — synchronisation en cours..."

### 15.3. Resolution de conflits

Grace au CRDT de Yjs, les modifications faites hors-ligne par differents utilisateurs sont mergees automatiquement sans conflit. L'algorithme de Yjs garantit la convergence : tous les pairs arrivent au meme etat final, quel que soit l'ordre de reception des modifications.

---

## 16. Suppression et propagation P2P

### 16.1. Problematique

Dans un systeme P2P sans serveur, comment informer tous les pairs qu'un document a ete supprime, y compris ceux qui sont hors-ligne au moment de la suppression ?

### 16.2. Solution : soft delete + propagation

**Etape 1 — Marquage (par le proprietaire) :**

```typescript
export function markDocumentDeleted(doc: Y.Doc): void {
  getMeta(doc).set("deleted", true);
}
```

Le flag `deleted: true` est mis dans le `Y.Map("meta")` du Y.Doc. Comme c'est une modification Yjs, elle sera automatiquement synchronisee avec tous les pairs via le CRDT.

**Etape 2 — Diffusion :**

```typescript
export async function deleteDocument(roomId: string): Promise<void> {
  const doc = createYDoc();
  const persistence = createIndexedDBProvider(doc, roomId);
  await persistence.whenSynced;          // Charge l'etat depuis IndexedDB
  markDocumentDeleted(doc);               // Marque comme supprime
  const webrtc = createWebRTCProvider(doc, roomId);
  await new Promise(resolve => setTimeout(resolve, 400)); // Attend la propagation
  webrtc.destroy();                       // Ferme la connexion
}
```

Le proprietaire ouvre temporairement une connexion WebRTC pendant 400ms pour propager le flag aux pairs en ligne.

**Etape 3 — Detection par les pairs :**

Dans `EditorPage`, un observateur surveille le champ `meta.deleted` :

```typescript
useEffect(() => {
  const meta = getMeta(ydoc);
  const observer = () => {
    if (isDocumentDeleted(ydoc)) {
      setDeletedByOwner(true);
      // Banniere rouge "Document supprime par le proprietaire"
      // Redirection vers "/" apres 3 secondes
    }
  };
  meta.observe(observer);
  return () => meta.unobserve(observer);
}, [ydoc]);
```

**Etape 4 — Propagation aux pairs hors-ligne :**

Au chargement du dashboard, pour chaque document marque comme supprime par le proprietaire :
1. Le Y.Doc est ouvert depuis IndexedDB
2. Une connexion WebRTC est creee pendant 400ms
3. Le flag `meta.deleted = true` est re-diffuse aux pairs qui se connectent
4. Cela permet une propagation en cascade meme si le proprietaire n'est plus en ligne

**Etape 5 — Purge apres 7 jours :**

```typescript
if (doc.deletedAt && Date.now() - doc.deletedAt > 7 * 24 * 60 * 60 * 1000) {
  await purgeLocalDocument(doc.id);       // Supprime la base IndexedDB du Y.Doc
  await deleteVersionsByDoc(doc.id);       // Supprime l'historique des versions
  await deleteDocumentRecord(doc.id);      // Supprime les metadonnees
}
```

---

## 17. Stockage local — IndexedDB

### 17.1. Vue d'ensemble

CoDraft utilise **4 bases IndexedDB distinctes** :

| Base de donnees | Store | Contenu | Module |
|----------------|-------|---------|--------|
| `{roomId}` (une par document) | Gere par y-indexeddb | Etat complet du Y.Doc (contenu + commentaires + meta) | `y-indexeddb` |
| `codraft-docs` | `"docs"` | Metadonnees des documents (titre, role, dates, participants) | `documentStore.ts` |
| `codraft-user` | `"user"` | Profil utilisateur, tokens d'acces, avertissement premiere utilisation | `userStore.ts` |
| `codraft-versions` | `"versions"` (index: `"docId"`) | Snapshots Yjs encodes, labels, apercu du contenu | `versionStore.ts` |

### 17.2. Acces aux bases

Toutes les fonctions de stockage utilisent l'API IndexedDB native du navigateur avec un pattern helper pour ouvrir la base et executer une transaction :

```typescript
// Pattern typique (simplifie)
function openDB(name, storeName): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}
```

### 17.3. Pourquoi pas localStorage ?

- `localStorage` est limite a ~5MB et ne supporte que les chaines de caracteres
- IndexedDB supporte les `Uint8Array` (necessaire pour les snapshots Yjs) et n'a pas de limite pratique
- IndexedDB est asynchrone et n'est pas bloquant sur le thread principal
- `y-indexeddb` est specifiquement concu pour persister les Y.Doc dans IndexedDB

---

## 18. Composants UI

### 18.1. Button — `src/components/ui/Button.tsx`

```typescript
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "danger-ghost" | "ghost";
  size?: "sm" | "md";
  loading?: boolean;
}
```

| Variante | Apparence |
|----------|-----------|
| `primary` | Fond bleu accent, texte blanc |
| `secondary` | Fond clair, bordure, texte fonce |
| `danger` | Fond rouge, texte blanc |
| `danger-ghost` | Fond rouge clair, texte rouge |
| `ghost` | Fond tres clair, texte gris |

- Affiche un spinner (`Loader2` de Lucide) quand `loading={true}`
- Desactive quand `loading` ou `disabled`

### 18.2. Badge — `src/components/ui/Badge.tsx`

Affiche le role de l'utilisateur avec une couleur :

| Role | Label | Couleur |
|------|-------|---------|
| `owner` | "Proprietaire" | Bleu accent |
| `editor` | "Editeur" | Vert |
| `viewer` | "Lecteur" | Gris |

### 18.3. Banner — `src/components/ui/Banner.tsx`

```typescript
type BannerVariant = "offline" | "deleted" | "unavailable" | "warning" | "error" | "synced";
```

| Variante | Icone | Couleur | Usage |
|----------|-------|---------|-------|
| `offline` | WifiOff | Jaune | Connexion perdue |
| `deleted` | Trash2 | Rouge | Document supprime par le proprietaire |
| `unavailable` | AlertCircle | Bleu | Information generale |
| `warning` | AlertTriangle | Jaune | Avertissement (ex: proprietaire absent) |
| `error` | AlertCircle | Rouge | Erreur (ex: token invalide) |
| `synced` | CheckCircle | Vert | Synchronisation terminee |

### 18.4. Avatar — `src/components/ui/Avatar.tsx`

- Cercle colore avec les initiales de l'utilisateur (1 ou 2 lettres)
- Couleur deterministe basee sur l'UUID ou l'index
- Indicateur vert (en ligne) ou gris (deconnecte) en bas a droite
- Option `dimmed` pour les utilisateurs deconnectes (filtre grayscale + opacite 0.6)

### 18.5. Modal — `src/components/ui/Modal.tsx`

```typescript
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "default" | "lg" | "xl";
}
```

- Fond semi-transparent au clic en dehors → ferme le modal
- Touche Escape → ferme le modal
- Focus automatique sur le panel a l'ouverture
- Arret de propagation des clics sur le contenu
- Attributs ARIA : `role="dialog"`, `aria-modal="true"`, `aria-labelledby`

### 18.6. Toast — `src/components/ui/Toast.tsx`

```typescript
type ToastVariant = "info" | "success" | "warning";
```

- Position fixe en bas au centre de l'ecran
- Auto-disparition apres 5 secondes
- Bouton de fermeture manuelle
- 3 variantes de couleur (bleu info, vert succes, jaune avertissement)

---

## 19. Systeme de types TypeScript

### 19.1. Types centraux — `src/types/index.ts`

```typescript
// Roles d'acces
export type Role = "owner" | "editor" | "viewer";

// Statut de validation du token
export type TokenStatus = "pending" | "valid" | "invalid-token" | "owner-absent";

// Resultat de la resolution du role
export type ResolveRoleResult =
  | { status: "valid"; role: Role }
  | { status: "invalid-token" }
  | { status: "owner-absent" };

// Etat d'awareness d'un utilisateur
export interface UserAwareness {
  name: string;
  uuid: string;
  color: string;     // Variable CSS "var(--color-user-N)"
  role: Role;
}

// Etat d'awareness du proprietaire (etendu)
export interface OwnerAwareness extends UserAwareness {
  accessToken: string | null;
  accessType: "view" | "edit";
}

// Commentaire avec positions absolues (pour l'affichage)
export interface CommentObject {
  id: string;
  authorName: string;
  authorUUID: string;
  anchorStart: number;
  anchorEnd: number;
  text: string;
  quotedText: string;
  createdAt: number;
  isResolved: boolean;
}

// Metadonnees de document
export interface DocumentMeta {
  id: string;
  isOwner: boolean;
  role: Role;
  createdAt: number;
  accessToken?: string;
  accessType?: "view" | "edit";
}
```

### 19.2. Autres interfaces notables

**DocRecord** (`documentStore.ts`) :
```typescript
interface DocRecord {
  id: string;
  title: string;
  isOwner: boolean;
  role: Role;
  createdAt: number;
  updatedAt: number;
  participants?: string[];
  deletedAt?: number;
}
```

**VersionRecord** (`versionStore.ts`) :
```typescript
interface VersionRecord {
  id: string;
  docId: string;
  label: string;
  createdAt: number;
  createdBy: string;
  type: "auto" | "manual";
  snapshotData: Uint8Array;
  contentPreview: string;
}
```

**StoredComment** (`useComments.ts`) :
```typescript
interface StoredComment {
  id: string;
  authorName: string;
  authorUUID: string;
  anchorStartRel: unknown;   // RelativePosition JSON
  anchorEndRel: unknown;
  text: string;
  quotedText?: string;
  createdAt: number;
  isResolved: boolean;
}
```

**PresenceUser** (`usePresence.ts`) :
```typescript
interface PresenceUser {
  clientId: number;
  user: UserAwareness;
  status: "online" | "disconnected";
}
```

---

## 20. Configuration, CI/CD et deploiement

### 20.1. Vite — `vite.config.ts`

```typescript
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "/codraft/",                // Sous-chemin de deploiement
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },  // Import alias @/
  },
});
```

### 20.2. TypeScript — `tsconfig.app.json`

- Target : ES2023
- JSX : react-jsx
- Mode strict active
- Path alias : `@/*` → `./src/*`
- `noUnusedLocals` et `noUnusedParameters` actives

### 20.3. Tailwind CSS — `tailwind.config.ts`

Theme personnalise :
- **Couleurs** : brand (dark blues), accent (periwinkle), user (8 couleurs), surface, border, success, warning, danger
- **Polices** : Montserrat (sans), JetBrains Mono (mono)
- **Tailles** : xs (10px) a 2xl (32px)
- **Espacements** : xs (4px) a 3xl (64px)
- **Border-radius** : sm (2px) a full (9999px)

### 20.4. ESLint — `eslint.config.js`

- ESLint recommended
- TypeScript ESLint recommended
- React Hooks rules
- React Refresh rules (Vite HMR)
- Prettier (desactive les regles de formatage conflictuelles)

### 20.5. Prettier — `.prettierrc`

```json
{
  "semi": true,
  "singleQuote": false,
  "tabWidth": 2,
  "trailingComma": "all",
  "printWidth": 80,
  "endOfLine": "lf"
}
```

### 20.6. Variables d'environnement — `.env.example`

```
# Dev :  VITE_SIGNALING_URL=ws://localhost:4444
# Prod : VITE_SIGNALING_URL=ws://192.168.166.84/codraft/ws/
```

### 20.7. CI/CD — `.gitlab-ci.yml`

Pipeline en 4 stages :

| Stage | Image | Actions |
|-------|-------|---------|
| **lint** | node:22 | `npm ci` → `npm run lint` → `npm run format:check` |
| **test** | node:22 | `npm ci` → `npm run test` |
| **build** | node:22 | `npm ci` → `VITE_SIGNALING_URL=$VITE_SIGNALING_URL npm run build` |
| **deploy** | alpine | SCP vers `192.168.166.84:/var/www/codraft/` (branche `develop` uniquement) |

### 20.8. Deploiement

- **Serveur** : Ubuntu a l'adresse `192.168.166.84`
- **Methode** : SCP via SSH (cle privee stockee dans les variables CI GitLab)
- **Repertoire web** : `/var/www/codraft/`
- **Signaling server** : accessible a `ws://192.168.166.84/codraft/ws/` (probablement derriere un reverse proxy Nginx)
- **Branche deployee** : `develop`

---

## 21. Flux de donnees complets

### 21.1. Flux d'edition collaborative

```
Utilisateur A tape "Hello"
    │
    ▼
CodeMirror detecte le changement
    │
    ▼
y-codemirror.next convertit en operation Yjs
    │
    ▼
Y.Text("content").insert(pos, "Hello")
    │
    ├──────────────────────────────────┐
    ▼                                  ▼
WebRTC Provider encode et envoie   IndexedDB Provider
l'update a tous les pairs          sauvegarde localement
    │
    ▼
Utilisateur B recoit l'update via WebRTC
    │
    ▼
Son Y.Doc local est mis a jour (CRDT merge)
    │
    ▼
y-codemirror.next applique dans son CodeMirror
    │
    ▼
L'apercu Markdown est re-rendu
```

### 21.2. Flux de partage

```
Proprietaire clique "Partager"
    │
    ▼
generateUUID() → accessToken
    │
    ├──► Stocke dans awareness : { accessToken, accessType: "edit" }
    │
    ▼
Lien genere : /doc/{roomId}#room={roomId}&token={accessToken}
    │
    ▼
Pair ouvre le lien
    │
    ▼
parsePeerTokenFromHash() → extrait le token
    │
    ▼
useYDoc cree Y.Doc + providers
    │
    ▼
resolveRole(provider, peerToken)
    │
    ├─── Proprietaire en ligne ? ──► Compare token ──► Valid/Invalid
    │
    └─── Proprietaire hors-ligne ? ──► Cherche relay ──► Valid/Owner-absent
    │
    ▼
Role attribue → setPeerAwareness()
    │
    ▼
Token persiste dans IndexedDB via saveDocumentAccess()
```

### 21.3. Flux de commentaire

```
Utilisateur selectionne du texte
    │
    ▼
Bouton flottant "Ajouter un commentaire" apparait
    │
    ▼
Modal avec texte cite + champ de saisie
    │
    ▼
addComment() :
  ├── Genere UUID
  ├── Cree RelativePosition pour start et end
  ├── Stringifie StoredComment
  └── Y.Map("comments").set(id, json)
    │
    ▼
Synchronisation automatique via CRDT vers tous les pairs
    │
    ▼
highlightPlugin detecte le nouveau commentaire
    │
    ▼
Decoration .cm-comment-highlight ajoutee dans l'editeur
    │
    ▼
CommentPanel affiche le commentaire
```

### 21.4. Flux de versionnement

```
Toutes les 5 minutes (ou manuellement) :
    │
    ▼
Y.snapshot(ydoc) → capture l'etat
    │
    ▼
Y.encodeSnapshot(snapshot) → Uint8Array
    │
    ▼
saveVersion({ snapshotData, label, ... }) → IndexedDB codraft-versions
    │
    ▼
enforceVersionLimit(docId) → supprime les auto > 40

Pour restaurer :
    │
    ▼
Y.decodeSnapshot(snapshotData) → snapshot
    │
    ▼
Y.createDocFromSnapshot(liveDoc, snapshot) → tempDoc
    │
    ▼
tempDoc.getText("content").toString() → contenu ancien
    │
    ▼
doc.transact(() => {
  ytext.delete(0, ytext.length);
  ytext.insert(0, ancienContenu);
})
    │
    ▼
La modification se propage a tous les pairs via CRDT
```

### 21.5. Flux de suppression

```
Proprietaire clique "Supprimer"
    │
    ▼
Modal de confirmation
    │
    ▼
saveDocument({ ...doc, deletedAt: Date.now() })
    │
    ▼
deleteDocument(roomId) :
  ├── Ouvre Y.Doc depuis IndexedDB
  ├── meta.set("deleted", true)
  ├── Ouvre WebRTC pendant 400ms (propagation)
  └── Ferme la connexion
    │
    ▼
Pairs en ligne recoivent meta.deleted = true
    │
    ├── Banniere "Document supprime"
    └── Redirection vers "/" apres 3s
    │
    ▼
Au prochain chargement du dashboard de chaque pair :
  ├── Verifie meta.deleted pour les docs partages
  ├── Si supprime → marque deletedAt localement
  └── Si deletedAt > 7 jours → purge complete
```

---

*Documentation generee pour le projet CoDraft — editeur collaboratif Markdown P2P.*

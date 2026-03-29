# CoDraft

Un éditeur Markdown collaboratif en temps réel, fonctionnant entièrement dans le navigateur — sans inscription requise.

Plusieurs utilisateurs peuvent co-éditer des documents simultanément grâce à une synchronisation pair-à-pair basée sur les CRDTs Yjs et WebRTC. Les documents sont persistés localement via IndexedDB.

## Fonctionnalités

- **Collaboration en temps réel** — Fusion sans conflit des modifications via Yjs, synchronisée par WebRTC
- **Sans compte** — Il suffit d'entrer un pseudo pour commencer à écrire ou partager
- **Éditeur Markdown** — CodeMirror 6 avec support du GitHub Flavored Markdown et prévisualisation HTML en direct
- **Présence des utilisateurs** — Visualisez qui édite grâce à des indicateurs colorés
- **Commentaires** — Commentaires inline avec suivi de résolution
- **Historique des versions** — Snapshots automatiques, sauvegardes manuelles, vue diff et restauration en un clic
- **Export** — Téléchargement des documents en Markdown, HTML ou PDF
- **Rôles** — Contrôle d'accès Propriétaire / Éditeur / Lecteur via des tokens partageables
- **Mode hors-ligne** — Persistance locale via IndexedDB ; les modifications se synchronisent à la reconnexion

## Stack technique

| Couche | Technologie |
|---|---|
| Framework | React 19 + TypeScript |
| Build | Vite 8 |
| Styles | Tailwind CSS 4 |
| Éditeur | CodeMirror 6 |
| Synchronisation | Yjs + y-webrtc + y-codemirror.next |
| Persistance | y-indexeddb (IndexedDB) |
| Markdown | remark + remark-gfm + remark-html |
| Routage | React Router DOM 7 |
| Tests | Vitest |

## Démarrage

### Prérequis

- Node.js 22+

### Installation

```bash
npm install
```

### Configuration

```bash
cp .env.example .env
```

| Variable | Description | Valeur par défaut (dev) |
|---|---|---|
| `VITE_SIGNALING_URL` | URL du serveur de signalisation WebRTC | `ws://localhost:4444` |

### Lancer (développement)

Démarrer l'application et le serveur de signalisation dans deux terminaux :

```bash
# Terminal 1 — frontend
npm run dev

# Terminal 2 — serveur de signalisation WebRTC
npm run signaling
```

L'application est accessible sur `http://localhost:5173/codraft/`.

### Build (production)

```bash
npm run build
```

Le résultat est généré dans `./dist/`.

## Scripts disponibles

| Commande | Description |
|---|---|
| `npm run dev` | Démarrer le serveur de développement Vite |
| `npm run signaling` | Démarrer le serveur de signalisation y-webrtc |
| `npm run build` | Vérification TypeScript + build de production |
| `npm run preview` | Prévisualiser le build de production |
| `npm run lint` | Lancer ESLint |
| `npm run format` | Formater les sources avec Prettier |
| `npm run format:check` | Vérifier le formatage sans modifier |
| `npm run test` | Lancer la suite de tests |

## Structure du projet

```
src/
├── pages/          # WelcomePage, DashboardPage, EditorPage
├── components/     # PresenceBar, CommentPanel, VersionHistoryPanel, composants UI
├── hooks/          # useYDoc, usePresence, useComments, useVersionHistory, ...
├── lib/            # Configuration Yjs, stores IndexedDB, markdown, export, utilitaires
├── types/          # Types TypeScript partagés
├── App.tsx         # Routeur et wrapper d'authentification
└── main.tsx        # Point d'entrée
_docs/
└── DESIGN.md       # Documentation du système de design
```

## Fonctionnement

1. L'utilisateur accède à l'application, entre un pseudo et arrive sur le tableau de bord.
2. La création d'un document génère un identifiant de room unique et un token propriétaire stockés dans IndexedDB.
3. Le partage de l'URL de la room (avec un token éditeur ou lecteur) permet aux autres de rejoindre via WebRTC.
4. Chaque pair fait tourner un CRDT Yjs qui fusionne les modifications sans conflit — aucune base de données serveur n'est nécessaire.
5. Le serveur de signalisation sert uniquement à établir la connexion WebRTC initiale ; les données du document ne le traversent jamais.

## Données et confidentialité

Toutes les données des documents sont stockées dans l'**IndexedDB du navigateur**. Rien n'est envoyé à un serveur, à l'exception de la poignée de main de signalisation WebRTC. Vider les données du navigateur supprimera vos documents.

## CI/CD

Le pipeline GitLab exécute lint → test → build → déploiement à chaque push. Le déploiement sur le serveur de production est déclenché automatiquement depuis la branche `develop`.

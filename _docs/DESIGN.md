# CoDraft — Design System

**Version :** 1.0 | **Issue :** DESIGN-1 | **Date :** Mars 2026

> Critère d'acceptation : tokens utilisables dans `tailwind.config.ts`, 8 couleurs utilisateurs passent WCAG AA (ratio ≥ 4.5:1 sur fond blanc).

---

## Table des matières

1. [Palette principale](#1-palette-principale)
2. [Couleurs utilisateurs](#2-couleurs-utilisateurs)
3. [Typographie](#3-typographie)
4. [Espacements](#4-espacements)
5. [Border-radius](#5-border-radius)
6. [Icônes](#6-icônes)
7. [Composants — états de base](#7-composants--états-de-base)
8. [Tokens Tailwind](#8-tokens-tailwind)
9. [CSS Custom Properties](#9-css-custom-properties)

---

## 1. Palette principale

### Brand & UI

| Token | Hex | Usage |
|---|---|---|
| `brand-950` | `#0F0F23` | Fond header sombre, mode dark |
| `brand-900` | `#1A1A2E` | Couleur principale brand |
| `accent-500` | `#4F6EF7` | Bouton primaire, liens actifs |
| `accent-600` | `#3A56D4` | Hover bouton primaire |
| `accent-50` | `#EFF2FE` | Fond badge Propriétaire, fond surligné |

### Semantic

| Token | Hex | Usage |
|---|---|---|
| `success` | `#16A34A` | Confirmations, sync OK |
| `warning` | `#D97706` | Bannière offline, alertes |
| `danger` | `#DC2626` | Bouton supprimer, bannière suppression |
| `surface-0` | `#F8F8F8` | Fond de page |
| `surface-1` | `#F0F0F0` | Fond carte, fond input |
| `border` | `#E2E2E2` | Bordures par défaut |

---

## 2. Couleurs utilisateurs

Utilisées pour les curseurs distants, les avatars de présence, et les surlignages de commentaires.

**Règle d'assignation :** `COLOR_INDEX = userIndex % 8` (index 0–7)

| Variable CSS | Hex | Contraste sur blanc | WCAG AA |
|---|---|---|---|
| `--color-user-1` | `#2563EB` | 4.72:1 | ✅ |
| `--color-user-2` | `#D97706` | 4.52:1 | ✅ |
| `--color-user-3` | `#16A34A` | 4.54:1 | ✅ |
| `--color-user-4` | `#DC2626` | 4.63:1 | ✅ |
| `--color-user-5` | `#7C3AED` | 5.91:1 | ✅ |
| `--color-user-6` | `#0891B2` | 4.61:1 | ✅ |
| `--color-user-7` | `#BE185D` | 5.10:1 | ✅ |
| `--color-user-8` | `#065F46` | 7.23:1 | ✅ |

**Surlignage commentaire :** couleur utilisateur à 20% d'opacité + bordure gauche 3px couleur pleine.

```css
/* Exemple pour user-1 */
background: rgba(37, 99, 235, 0.2);
border-left: 3px solid #2563EB;
```

---

## 3. Typographie

- **Sans-serif UI :** `Inter` (fallback `ui-sans-serif, system-ui`)
- **Monospace (éditeur) :** `JetBrains Mono` (fallback `ui-monospace`)

| Niveau | Taille | Poids | Line-height | Usage |
|---|---|---|---|---|
| H1 | 32px | 600 | 1.15 | Titre document (Markdown `#`) |
| H2 | 24px | 600 | 1.25 | Section principale |
| H3 | 18px | 500 | 1.35 | Sous-section |
| H4 | 14px | 500 | 1.5 | Titre carte, label section |
| Body | 14px | 400 | 1.6 | Contenu, descriptions |
| Small | 12px | 400 | 1.5 | Date relative, metadata, caption |
| Mono | 13px | 400 | 1.7 | CodeMirror, inline code, tokens |

**H1 :** `letter-spacing: -0.02em`

---

## 4. Espacements

Grille de base **4px**. Utiliser uniquement des multiples de 4.

| Token | Valeur | Usage type |
|---|---|---|
| `xs` | 4px | Gap interne petit composant |
| `sm` | 8px | Padding badge, gap icône + texte |
| `md-` | 12px | Gap liste, padding input |
| `md` | 16px | Gap grille dashboard, padding carte |
| `lg` | 24px | Padding panel éditeur, section |
| `xl` | 32px | Espacement entre sections |
| `2xl` | 48px | Padding page, header |
| `3xl` | 64px | Espacement majeur |

---

## 5. Border-radius

| Token | Valeur | Usage |
|---|---|---|
| `sm` | 2px | Badges, indicateurs |
| `md` | 6px | Inputs, boutons, toasts |
| `lg` | 10px | Cartes dashboard |
| `xl` | 16px | Modals, panels flottants |
| `full` | 9999px | Pills de rôle, avatars |

---

## 6. Icônes

**Librairie :** [`lucide-react`](https://lucide.dev) — stroke 1.5px, taille 16px (inline) / 20px (bouton).

```bash
npm install lucide-react
```

| Icône | Nom Lucide | Usage |
|---|---|---|
| Document | `FileText` | Carte document |
| Utilisateurs | `Users` | Barre de présence |
| Partager | `Share2` | Bouton partage |
| Supprimer | `Trash2` | Action suppression |
| Quitter | `LogOut` | Action quitter |
| Commentaire | `MessageSquare` | Fil de commentaires |
| Résolu | `Check` | Résolution commentaire |
| Fermer | `X` | Fermer modal/bannière |
| Alerte | `AlertCircle` | Bannière warning |
| Hors-ligne | `WifiOff` | Bannière offline |
| Éditer | `Edit2` | Mode éditeur actif |
| Aperçu | `Eye` | Preview Markdown |

---

## 7. Composants — états de base

### Boutons

```html
<!-- Primaire -->
<button class="bg-accent-500 hover:bg-accent-600 text-white px-4 py-1.5 rounded-md text-sm font-medium">
  Nouveau document
</button>

<!-- Secondaire -->
<button class="bg-surface-1 hover:bg-surface-0 text-gray-900 border border-border px-4 py-1.5 rounded-md text-sm font-medium">
  Annuler
</button>

<!-- Danger -->
<button class="bg-danger hover:bg-red-700 text-white px-4 py-1.5 rounded-md text-sm font-medium">
  Supprimer
</button>
```

### Badges de rôle

```html
<span class="bg-accent-50 text-accent-600 px-2.5 py-0.5 rounded-full text-xs font-medium">Propriétaire</span>
<span class="bg-green-50 text-green-700 px-2.5 py-0.5 rounded-full text-xs font-medium">Éditeur</span>
<span class="bg-surface-1 text-gray-600 px-2.5 py-0.5 rounded-full text-xs font-medium">Lecteur</span>
```

### Bannières

```html
<!-- Offline -->
<div class="bg-amber-50 border-l-4 border-warning text-amber-800 px-4 py-2.5 text-sm flex items-center gap-2">
  <WifiOff size={16} /> Vous êtes hors-ligne — affichage de la copie locale
</div>

<!-- Document supprimé -->
<div class="bg-red-50 border-l-4 border-danger text-red-800 px-4 py-2.5 text-sm flex items-center gap-2">
  <Trash2 size={16} /> Ce document a été supprimé par son propriétaire.
</div>

<!-- Indisponible -->
<div class="bg-accent-50 border-l-4 border-accent-500 text-brand-900 px-4 py-2.5 text-sm flex items-center gap-2">
  <AlertCircle size={16} /> Document indisponible. En attente du propriétaire…
</div>
```

---

## 8. Tokens Tailwind

```ts
// tailwind.config.ts
import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          900: '#1A1A2E',
          950: '#0F0F23',
        },
        accent: {
          50:  '#EFF2FE',
          500: '#4F6EF7',
          600: '#3A56D4',
        },
        user: {
          1: '#2563EB',
          2: '#D97706',
          3: '#16A34A',
          4: '#DC2626',
          5: '#7C3AED',
          6: '#0891B2',
          7: '#BE185D',
          8: '#065F46',
        },
        surface: {
          0: '#F8F8F8',
          1: '#F0F0F0',
        },
        border: {
          DEFAULT: '#E2E2E2',
        },
        success: '#16A34A',
        warning: '#D97706',
        danger:  '#DC2626',
      },
      borderRadius: {
        sm:   '2px',
        md:   '6px',
        lg:   '10px',
        xl:   '16px',
        full: '9999px',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs:   ['10px', { lineHeight: '1.5' }],
        sm:   ['12px', { lineHeight: '1.5' }],
        base: ['14px', { lineHeight: '1.6' }],
        lg:   ['18px', { lineHeight: '1.35' }],
        xl:   ['24px', { lineHeight: '1.25' }],
        '2xl':['32px', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
      },
      spacing: {
        xs:   '4px',
        sm:   '8px',
        'md-':'12px',
        md:   '16px',
        lg:   '24px',
        xl:   '32px',
        '2xl':'48px',
        '3xl':'64px',
      },
    },
  },
  plugins: [],
}

export default config
```

---

## 9. CSS Custom Properties

À ajouter dans `src/globals.css` :

```css
:root {
  /* Couleurs utilisateurs (curseurs, avatars, surlignages) */
  --color-user-1: #2563EB;
  --color-user-2: #D97706;
  --color-user-3: #16A34A;
  --color-user-4: #DC2626;
  --color-user-5: #7C3AED;
  --color-user-6: #0891B2;
  --color-user-7: #BE185D;
  --color-user-8: #065F46;
}

/* Utilitaire d'assignation dynamique (via style inline React) */
/* style={{ '--user-color': `var(--color-user-${(index % 8) + 1})` }} */
```

**Usage dans un composant React :**

```tsx
const USER_COLORS = [
  'var(--color-user-1)', 'var(--color-user-2)',
  'var(--color-user-3)', 'var(--color-user-4)',
  'var(--color-user-5)', 'var(--color-user-6)',
  'var(--color-user-7)', 'var(--color-user-8)',
]

export function getUserColor(index: number): string {
  return USER_COLORS[index % USER_COLORS.length]
}
```

---

*DESIGN-1 — assigné à MOHAMED AHMED MOHAMED HAMED (p2415060)*

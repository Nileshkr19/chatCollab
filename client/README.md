# ChatCollab — Client

Web frontend for **ChatCollab**, built with React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query, Zustand, and Socket.IO. Connects directly to the Express + Socket.IO backend in `../server`.

**📚 Documentation:**

- 🏗️ [Frontend Architecture](./docs/FRONTEND_ARCHITECTURE.md) — Layering, state boundaries, real-time sync, theming, and bundle splitting
- 🔌 [Backend Integration Matrix](./docs/BACKEND_INTEGRATION_MATRIX.md) — Verified REST API and Socket.IO contract mapping against `server/`

---

## Features

- **Authentication**: Registration, email verification, login, password reset, and automatic `401` single-flight refresh token rotation via `httpOnly` cookie
- **Workspaces & RBAC**: Workspace switcher, creation, ownership transfer, member directory/invites, and configurable workspace role permissions
- **Real-Time Chat & DMs**: Public/private group channels, 1-to-1 direct messages, threaded replies, message editing/soft deletion, pinning, read receipts, typing indicators, and live presence
- **Emoji Reactions & Attachments**: Searchable Unicode emoji picker (`emoji-mart` + `@emoji-mart/data`) with skin tones, plus file/image/audio/video attachments with upload progress
- **Channel Tasks & Kanban**: List and Kanban board views across accessible group channels, assignees, subtasks, comments, and task activity timeline
- **Global Search, Notifications & Settings**: Workspace search (`Messages`, `Files`, `Channels`, `Direct Messages`, `People`), notification center & preferences, user profile/avatar management, and runtime dark/light/system theme + message density preferences

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework & Build** | React 19, TypeScript, Vite 8 |
| **Routing** | React Router 8 (`createBrowserRouter`) |
| **Server State & HTTP** | TanStack Query v5, Axios (`withCredentials: true`) |
| **Client State** | Zustand |
| **Real-Time** | `socket.io-client` |
| **UI, Forms & Validation** | Tailwind CSS v4, Radix UI primitives, Lucide React, Sonner, React Hook Form, Zod |
| **Emoji Picker** | `emoji-mart`, `@emoji-mart/data` (lazy-loaded) |
| **Linting** | `oxlint` |

---

## Getting Started

### Prerequisites

- **Node.js 20+**
- Running ChatCollab backend server (`../server`)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` (for both dev and production builds) or `.env.development` (for `npm run dev`):

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Notes:
- Match the port (`5000`) to your backend `PORT`, and keep `/api` on `VITE_API_BASE_URL`.
- Do **not** add `MODE`, `PROD`, or `DEV` to `.env` — Vite injects those automatically.
- Never place database URLs, JWT secrets, or service-role keys in `VITE_*` variables.

### 3. Available scripts

```bash
# Start Vite dev server (default http://localhost:5173)
npm run dev

# Type-check with TypeScript
npm run typecheck

# Lint with oxlint
npm run lint

# Build production bundle (tsc -b && vite build)
npm run build

# Preview built production bundle locally
npm run preview
```

---

## Project Structure

```text
client/
├── docs/
│   ├── BACKEND_INTEGRATION_MATRIX.md
│   └── FRONTEND_ARCHITECTURE.md
├── public/
│   └── favicon.svg
├── src/
│   ├── app/                  # App root, React Query/Toaster providers, browser router
│   ├── components/
│   │   ├── common/           # ConfirmDialog, ErrorBoundary, NotFoundPage, StatusState
│   │   ├── layout/           # AppHeader, AppSidebar, QuickSearchOverlay, RightContextPanel, UserAvatar, WorkspaceSwitcher
│   │   └── ui/               # Radix-backed UI primitives (Button, Card, Dialog, Input, etc.)
│   ├── constants/            # App constants, attachment limits, default permission matrices
│   ├── features/             # Domain modules (auth, workspaces, channels, chat, attachments, direct-messages, notifications, tasks, search, settings, shell, landing)
│   ├── hooks/                # useRealtimeSync & useChannelRealtimeRoom
│   ├── layouts/              # PublicLayout & AppLayout
│   ├── lib/                  # Runtime env validation (env.ts), capability helpers, theme helper
│   ├── services/
│   │   ├── api/              # Axios instance, single-flight 401 refresh interceptor, error normalization
│   │   ├── contracts/        # Typed service interfaces
│   │   └── socket/           # RealtimeAdapter contract & SocketIoRealtimeAdapter
│   ├── stores/               # Zustand stores (auth, workspace, ui, realtime)
│   ├── styles/               # CSS custom property tokens (dark & light themes)
│   └── types/                # API envelope & domain TypeScript interfaces
├── .env.example
├── .oxlintrc.json
├── index.html
├── package.json
└── vite.config.ts
```

---

## Application Routes

Configured in [`src/app/router.tsx`](./src/app/router.tsx):

- **Public**: `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`
- **Authenticated**:
  - `/app` — Workspace index / redirect
  - `/app/workspaces/new` — Create workspace
  - `/app/settings/profile`, `/app/settings/preferences` — Account profile & UI preferences
  - `/app/:workspaceId` — Workspace home
  - `/app/:workspaceId/channels/:channelId` — Channel chat, threads, pins, attachments, members
  - `/app/:workspaceId/dm`, `/app/:workspaceId/dm/:conversationId` — Direct messages
  - `/app/:workspaceId/members`, `/app/:workspaceId/invitations` — Workspace members & channel invitations
  - `/app/:workspaceId/tasks` — Channel tasks & Kanban board
  - `/app/:workspaceId/notifications`, `/app/:workspaceId/search`, `/app/:workspaceId/settings`

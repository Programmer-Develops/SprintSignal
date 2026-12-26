# SprintSignal

**A risk-aware Kanban board for small teams that turns sprint state into grounded, actionable stand-up updates.**

SprintSignal goes beyond a standard Trello-style board by surfacing delivery risks directly on the board (explicit blockers, overdue deadlines, stalled active cards, unresolved dependencies, WIP limit breaches, and assignee bottlenecks) and pairing them with **AI Board Pulse** and **server-enforced Role-Based Access Control (Owner / Member / Viewer)**.

---

## Key Capabilities

### Core Project Management
- **Multi-Board Workspace**: Switch between sprint boards with live health score badges in the sidebar, create new boards, and edit sprint goals.
- **Lists with Workflow Stages & WIP Limits**: Columns support explicit workflow stages (`backlog`, `active`, `review`, `done`) and configurable WIP limits (e.g., `4/3` warning strip when exceeded).
- **Risk-Aware Cards & Slide-Over Drawer**: Structured card keys (`SS-103`), priorities, labels, real ISO due dates, explicit health status (`On Track`, `At Risk`, `Blocked` with required blocker reason), cross-card dependencies (`Blocked By`), subtasks/checklists, and stand-up notes.
- **Drag-and-Drop Persistence**: Smooth drag-and-drop across and within columns via `@dnd-kit`, optimistically updating the UI and persisting atomically to MongoDB (`POST /api/boards/:id/reorder`) with automatic rollback on server rejection.
- **Live Risk Triage & Filtering**: Instant search across keys/titles/blockers, quick filters (`At Risk`, `Overdue`, `My Tasks`), assignee filter, and priority filter.
- **Daylight Studio & Dark Studio Themes**: Crisp, high-legibility light theme with an instant dark mode toggle.

### Bonus Feature 1: Grounded AI "Board Pulse"
Turns the current board state into a crisp stand-up update answering three specific questions:
1. **What got done?** — Recent completions, velocity percentage, and verified subtasks.
2. **What's blocked or at risk — and why?** — Ranked by severity (`CRITICAL`, `HIGH`, `MEDIUM`) with concrete reasons (blocker notes, days overdue, days stalled, dependency chains, WIP limit overload, or assignee bottlenecks).
3. **What should the team do next?** — Prioritized next actions with recommended owners.

**How Grounding Works (No Generic Chatbot Hallucinations):**
```text
Board State (MongoDB)
   │
   ▼
1. Deterministic Risk Signal Engine (server/services/riskEngine.js)
   Computes exact facts: overdue days, stalled age, blocker reasons,
   unresolved dependencies, WIP breaches, assignee load, health score (0-100)
   │
   ▼
2. Hybrid Synthesizer (server/services/boardPulseService.js)
   • If GEMINI_API_KEY or OPENAI_API_KEY is configured: sends structured
     facts to LLM requesting strict JSON referencing real cardIds
   • Citation Guardrail validates every cardId against actual board cards
   • If no key is set or LLM times out: seamlessly uses the grounded
     deterministic synthesizer so Board Pulse always works instantaneously
   │
   ▼
3. Interactive Board Grounding (BoardPulsePanel.jsx)
   • Every insight renders clickable task evidence chips (e.g. SS-103)
   • Clicking a chip spotlights & scrolls directly to that card on the board
   • Clicking ↗ opens the card drawer to unblock or update immediately
   • One-click "Copy as Markdown" exports a Slack/stand-up ready summary
```

### Bonus Feature 2: Role-Based Access Control (Owner / Member / Viewer)
Real **JWT authentication** (`bcryptjs` + `jsonwebtoken`) with **server-enforced RBAC middleware** (`requireAuth` + `requireBoardRole`) — not just hidden UI buttons.

| Capability | Owner | Member | Viewer | Server Enforcement |
|---|:---:|:---:|:---:|---|
| View boards, cards & risk signals | Yes | Yes | Yes | `requireBoardRole(['owner','member','viewer'])` |
| Run & copy AI Board Pulse | Yes | Yes | Yes | `POST /api/boards/:id/pulse` |
| Create, edit, comment & drag cards | Yes | Yes | No | `403 FORBIDDEN_ROLE` for Viewer |
| Flag blockers & toggle subtasks | Yes | Yes | No | `403 FORBIDDEN_ROLE` for Viewer |
| Create, rename, delete lists & WIP limits | Yes | No | No | `requireBoardRole(['owner'])` |
| Invite members & modify roles | Yes | No | No | `requireBoardRole(['owner'])` (last Owner protected) |
| Edit board settings / delete board | Yes | No | No | `requireBoardRole(['owner'])` |

For instant evaluation without a signup wall, the top-right **Role Switcher** lets reviewers switch between three seeded accounts (**Owner**, **Member**, **Viewer**) using real signed JWTs via `/api/auth/demo-login`, or open **Sign In / Create Account** to register a brand-new user with their own board.

---

## Tech Stack & Project Structure

- **Frontend**: React 19, Vite 8, `@dnd-kit/core`, `@dnd-kit/sortable`, `lucide-react`, custom CSS design tokens
- **Backend**: Node.js, Express 5, Mongoose 9 (MongoDB), `bcryptjs`, `jsonwebtoken`, native `fetch` for Gemini/OpenAI APIs
- **Resilient Persistence**: MongoDB as primary store with automatic `localStorage` offline demo fallback if the API server is unreachable (indicated transparently by the sidebar sync pill).

```text
SprintSignal/
├── client/
│   ├── src/
│   │   ├── api/            # Auth & board REST clients with typed ApiError handling
│   │   ├── components/     # Sidebar, Header, FilterBar, ListColumn, TaskCard,
│   │   │                   # TaskModal drawer, BoardPulsePanel, TeamAccessModal, AuthModal
│   │   ├── hooks/          # useWorkspace (optimistic DnD, JWT session, offline fallback)
│   │   ├── pages/          # BoardPage orchestration & spotlight grounding
│   │   └── utils/          # Risk Signal Engine mirror, RBAC matrix, demo seed data
│   └── vite.config.js      # /api proxy to Express in local dev
├── server/
│   ├── config/db.js        # MongoDB connection management
│   ├── controllers/        # Auth & granular Board/List/Card/Member/Pulse controllers
│   ├── middleware/         # JWT verification, requireBoardRole RBAC, errorHandler
│   ├── models/             # User & Board (embedded lists, cards, members, audit log)
│   ├── routes/             # /api/auth and /api/boards route definitions
│   ├── services/           # riskEngine.js, boardPulseService.js, seedService.js
│   └── src/server.js       # Express entry point (+ optional single-service static client)
└── render.yaml             # Free-tier single-service Render deployment blueprint
```

---

## Local Setup

### Prerequisites
- Node.js 20+ (tested on Node 22)
- Local MongoDB or a free [MongoDB Atlas](https://www.mongodb.com/atlas) M0 connection string

### 1. Configure Environment Variables
```bash
cp server/.env.example server/.env
```
Edit `server/.env`:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/sprintsignal
PORT=5000
JWT_SECRET=your-random-secret
CLIENT_ORIGIN=http://localhost:5173
# Optional — leave blank to use the built-in grounded deterministic Risk Engine
GEMINI_API_KEY=
```

### 2. Install & Run Backend + Frontend
```bash
# Terminal 1 — Express API (auto-seeds demo users & boards on first boot)
cd server
npm install
npm run dev

# Terminal 2 — React + Vite client (proxies /api to localhost:5000)
cd client
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Free Deployment (No Credit Card Required)

### Option A: Single-Service on Render Free Tier + MongoDB Atlas Free M0 (Recommended)
1. Create a free MongoDB Atlas M0 cluster and allow network access (`0.0.0.0/0`) to obtain your `MONGODB_URI`.
2. Push this repository to GitHub and create a **Blueprint** or **Web Service** on [Render](https://render.com) pointing to this repo (uses `render.yaml` automatically):
   - **Build Command**: `cd client && npm ci && npm run build && cd ../server && npm ci`
   - **Start Command**: `cd server && node src/server.js`
   - **Env Vars**: `SERVE_CLIENT=true`, `MONGODB_URI=<atlas-uri>`, `JWT_SECRET=<random>`, optional `GEMINI_API_KEY=<free-key-from-aistudio>`.
3. Express serves both the `/api/*` endpoints and the compiled Vite SPA from one live URL.

### Option B: Split Hosting (Vercel / Netlify Frontend + Render API)
1. Deploy `server/` on Render (`SERVE_CLIENT=false`, `CLIENT_ORIGIN=https://your-app.vercel.app`).
2. Deploy `client/` on Vercel or Netlify with `VITE_API_URL=https://your-api.onrender.com`.

---

## What I Would Improve Next

1. **Real-Time Multi-User Sync (WebSockets / SSE)**: Broadcast card moves, blocker flags, and role changes live across connected teammates via Socket.IO or MongoDB Change Streams with optimistic conflict resolution.
2. **Automated Risk Alerts & Integrations**: Push critical blocker alerts and daily Board Pulse briefs to Slack/Discord webhooks, and link GitHub PR states automatically to cards in `In Review`.
3. **Granular Card-Level Audit & Cycle-Time Analytics**: Track stage entry/exit timestamps in a dedicated time-series collection to plot lead time, cycle time, and sprint burndown trends.
4. **Automated Test Suite**: Add Vitest unit tests for the Risk Signal Engine edge cases (DST/timezone boundaries, circular dependencies) and Supertest integration tests verifying every RBAC `403` guard.
5. **Email Invitations & Refresh Tokens**: Replace single short-lived JWT storage with HTTP-only refresh cookies and tokenized email invites for external collaborators.

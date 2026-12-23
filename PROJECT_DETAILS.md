# SkillSync AI — Project Documentation & Change Log

> **Living Document:** This file documents the complete architecture, implemented modules, file structure, API endpoints, real-time events, and a chronological log of all changes made to **SkillSync AI**. Every future update or modification to the project will be recorded in the **Change Log** section below.

---

## 0. සිංහලෙන් ව්‍යාපෘති හැඳින්වීම (මේකෙන් මොකක්ද වෙන්නේ?)

**SkillSync AI** කියන්නේ කණ්ඩායම්වලට (Teams) ව්‍යාපෘති සැලසුම් කරන්න, කාර්යයන් (Tasks) බෙදා දෙන්න, real-time එකට එකට වැඩ කරන්න, ප්‍රගතිය බලන්න සහ අවදානම් (Risks) කලින් හඳුනාගන්න උදව් කරන **AI බලයෙන් ක්‍රියාත්මක වන ව්‍යාපෘති කළමනාකරණ පද්ධතියක් (Project Management & Collaboration Platform)**.

### ප්‍රධාන වශයෙන් මෙම පද්ධතියෙන් සිදුවන දේවල්:
1. **ආරක්ෂිත පිවිසීම සහ ආයතන කළමනාකරණය (Auth & Multi-Tenant Organizations):**
   - එක් එක් ආයතනයට (Organization) වෙනම workspace එකක් තිබෙන අතර, එක් ආයතනයක දත්ත වෙනත් ආයතනයකට පෙනෙන්නේ නැත.
   - `Owner`, `Admin`, `ProjectManager`, `Member`, `Viewer` ලෙස roles අනුව අවසර (RBAC) පාලනය වේ.
2. **කණ්ඩායම් සාමාජිකයින්ගේ කුසලතා පැතිකඩ (Skill Profiles):**
   - සෑම සාමාජිකයෙකුටම තමන් දන්නා skills (උදා: React, Node.js, MongoDB), proficiency level (1–5) සහ සතිපතා වැඩ කළ හැකි පැය ගණන (Weekly Capacity) ඇතුළත් කළ හැක. Manager කෙනෙකුට එම skills verify කළ හැක.
3. **AI ව්‍යාපෘති සැලසුම්කරණය (AI Project Planning & Task Breakdown):**
   - ව්‍යාපෘතියේ අරමුණ කෙටියෙන් ලියා දුන් විට, AI මඟින් අදියර (Milestones) සහ කාර්යයන් (Tasks) ලැයිස්තුවක් **Draft** එකක් ලෙස සකස් කර දෙයි. පරිශීලකයා එය පරීක්ෂා කර අනුමත (Approve) කළ පසුව පමණක් database එකට save වේ.
4. **කුසලතා අනුව Task බෙදා දීමේ නිර්දේශ (Intelligent Task Assignment):**
   - Task එකකට අවශ්‍ය skills සහ සාමාජිකයින්ගේ දැනට තිබෙන workload එක බලා, හොඳම සුදුසු සාමාජිකයින් 3 දෙනා AI මඟින් හේතු (rationale) සමඟ නිර්දේශ කරයි. අවසන් තීරණය ගන්නේ Manager විසිනි.
5. **Real-Time Kanban Board & Collaboration:**
   - `Backlog`, `To Do`, `In Progress`, `In Review`, `Done` ලෙස drag-and-drop Kanban board එකක් ඇත. එක් අයෙක් card එකක් move කළ සැණින් Socket.IO හරහා අනෙක් සියලු දෙනාටම එය එවෙලේම පෙනේ. Task comments සහ `@mentions` සමඟ live notifications ද ලැබේ.
6. **AI අවදානම් විශ්ලේෂණය සහ Analytics (AI Risk Analysis & Reporting):**
   - ප්‍රමාද වූ tasks, වැඩ වැඩි (overloaded) සාමාජිකයින් සහ deadline අවදානම් AI මඟින් හඳුනාගෙන විසඳුම් යෝජනා කරයි. Recharts හරහා කණ්ඩායම් ප්‍රගතිය සහ skill coverage ප්‍රස්තාර ලෙස බලාගත හැක.

> **වැදගත් මූලධර්මය:** මෙහි AI ක්‍රියා කරන්නේ **උපදේශකයෙකු (Advisory Copilot)** ලෙස පමණි. කිසිදු වැදගත් තීරණයක් (auto-assign කිරීම හෝ auto-delete කිරීම) මිනිස් අනුමැතියකින් තොරව AI විසින් ස්වයංක්‍රීයව සිදු නොකරයි.

---

## 1. Project Summary

**SkillSync AI** is a multi-tenant MERN stack team collaboration and project management platform with human-in-the-loop AI assistance.

- **Technology Stack:**
  - **Database:** MongoDB Atlas (`mongoose`)
  - **Backend:** Node.js, Express.js, Socket.IO, JWT (`jsonwebtoken`), `bcryptjs`, `zod`, `helmet`, `express-rate-limit`, `@google/generative-ai`
  - **Frontend:** React.js (Vite), Tailwind CSS, `react-router-dom`, `axios`, `socket.io-client`, `@dnd-kit/core` + `@dnd-kit/sortable`, `recharts`, `lucide-react`

- **Core Design Principles:**
  1. **Organization-Level Tenant Isolation:** All tenant-owned queries and Socket.IO rooms verify `organizationId` via `requireOrgContext` middleware and `Membership` records.
  2. **Role-Based Access Control (RBAC):** Supports `Owner`, `Admin`, `ProjectManager`, `Member`, and `Viewer` roles per organization.
  3. **Advisory AI (Human-in-the-Loop):** Gemini AI generates draft plans, task breakdowns, assignee recommendations, and risk analyses, with deterministic fallbacks when `GEMINI_API_KEY` is absent or fails. No AI output mutates production state without explicit user approval.

---

## 2. Repository Structure

```text
skill sinc/
├── .gitignore
├── REQUIREMENTS.md                 # Software Requirements Specification (SRS)
├── PROJECT_DETAILS.md              # This living project documentation & changelog
├── server/
│   ├── .env.example                # Environment variable template
│   ├── package.json
│   └── src/
│       ├── server.js               # HTTP + Socket.IO entry point
│       ├── app.js                  # Express app, middleware, API route mounting
│       ├── config/
│       │   ├── db.js               # MongoDB connection
│       │   └── env.js              # Zod-validated environment config
│       ├── middleware/
│       │   ├── auth.js             # authenticate, requireOrgContext, requireRole
│       │   ├── errorHandler.js     # ApiError, asyncHandler, global error handler
│       │   ├── rateLimiters.js     # apiLimiter, authLimiter, aiLimiter
│       │   └── validate.js         # Zod request validation middleware
│       ├── sockets/
│       │   └── index.js            # Socket.IO JWT auth, org/project rooms, presence
│       └── modules/
│           ├── auth/               # User registration, login, refresh rotation, logout
│           ├── organizations/      # Orgs, memberships, invitations, workload calc
│           ├── skills/             # Member skill profiles & manager verification
│           ├── projects/           # Projects & milestones CRUD
│           ├── tasks/              # Tasks CRUD, batch creation, Kanban move
│           ├── comments/           # Task comments & @mention notifications
│           ├── notifications/      # Persistent + real-time Socket.IO notifications
│           ├── ai/                 # Gemini service, AI planner, breakdown, assignees, risks
│           └── analytics/          # Aggregated metrics for Recharts dashboards
└── client/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js              # Dev proxy for /api and /socket.io -> :5000
    └── src/
        ├── main.jsx
        ├── App.jsx                 # Routing & context providers
        ├── index.css               # Tailwind & scrollbar styles
        ├── api/client.js           # Axios instance with JWT refresh & org header
        ├── context/
        │   ├── AuthContext.jsx     # Auth state, org switcher, memberships
        │   └── SocketContext.jsx   # Socket.IO connection & org room management
        ├── components/
        │   └── Layout.jsx          # Sidebar, org switcher, live sync badge, notifications
        └── pages/
            ├── AuthPage.jsx        # Login & registration with org creation
            ├── DashboardPage.jsx   # Workspace KPIs & recent projects
            ├── ProjectsPage.jsx    # Project list & creation modal
            ├── ProjectBoardPage.jsx# dnd-kit Kanban, real-time sync, comments, AI tools
            ├── AIPlannerPage.jsx   # AI project plan generator & approval workflow
            ├── SkillsPage.jsx      # Personal skill editor & org skill directory
            ├── TeamPage.jsx        # Member roles, invites, workload utilization
            └── AnalyticsPage.jsx   # Recharts visualizations (status, priority, utilization, skills)
```

---

## 3. Backend API Overview (`/api/v1`)

| Module | Base Path | Key Capabilities |
| :--- | :--- | :--- |
| **Health** | `/api/v1/health` | Service health check |
| **Auth** | `/api/v1/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me` |
| **Organizations** | `/api/v1/organizations` | Create org, accept invite, `GET /current`, `GET /members` (with workload), invite/update/remove members |
| **Skills** | `/api/v1/skills` | `GET /` (org directory), `GET /:userId`, `PUT /me`, `PATCH /:userId/skills/:skillId/verify` |
| **Projects** | `/api/v1/projects` | Project CRUD + milestone CRUD (`/:projectId/milestones`) |
| **Tasks** | `/api/v1/tasks` | List/filter tasks, create, `POST /batch`, update, `PATCH /:taskId/move`, delete, comments CRUD |
| **Notifications** | `/api/v1/notifications` | List unread/all, mark single or all as read |
| **AI** | `/api/v1/ai` | `POST /plan`, `POST /breakdown`, `POST /recommend-assignees`, `POST /risks/analyze`, `GET /risks/:projectId`, `PATCH /risks/:analysisId/items/:riskItemId` |
| **Analytics** | `/api/v1/analytics` | `GET /overview` (optional `?projectId=...`) |

---

## 4. Real-Time Events (Socket.IO)

- **Rooms:**
  - `user:<userId>` — Personal notifications (`notification:new`)
  - `org:<orgId>` — Organization context room
  - `project:<projectId>` — Kanban board sync & live presence
- **Events:**
  - `task:created`, `task:updated`, `task:moved`, `task:deleted`
  - `comment:added`, `comment:typing`
  - `presence:update`
  - `notification:new`

---

## 5. Setup & Running Locally

1. **Configure Environment:**
   Copy `server/.env.example` to `server/.env` and provide:
   - `MONGODB_URI` (MongoDB Atlas connection string)
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (min 16 characters each)
   - `GEMINI_API_KEY` (optional — deterministic fallbacks activate automatically if omitted)
2. **Start Backend (`server/`):**
   ```powershell
   cd server
   npm run dev
   ```
3. **Start Frontend (`client/`):**
   ```powershell
   cd client
   npm run dev
   ```
4. **Build Verification:**
   - Frontend: `cd client; npm run build`
   - Backend syntax: `cd server; node --check src/server.js; node --check src/app.js`

---

## 6. Change Log (All Project Modifications)

| Date | Summary of Changes | Affected Files |
| :--- | :--- | :--- |
| **2026-12-01** | Created initial Software Requirements Specification (SRS) covering all 12 modules, RBAC, AI guardrails, Socket.IO, and MongoDB schemas. | `REQUIREMENTS.md` |
| **2026-12-01** | Built complete backend modular monolith (`server/`) with Express, Mongoose models, JWT + refresh rotation, org RBAC, Socket.IO gateway, Gemini AI service + deterministic fallbacks, and analytics aggregations. | `server/package.json`, `server/.env.example`, `server/src/**` |
| **2026-12-01** | Built React + Vite + Tailwind frontend (`client/`) with Auth/Socket contexts, `dnd-kit` Kanban board, AI Planner, Task Breakdown, Assignee Recommendations, Risk Analysis drawer, Skill Profiles, Team management, and `Recharts` Analytics. | `client/package.json`, `client/vite.config.js`, `client/src/**`, `.gitignore` |
| **2026-12-01** | Verified frontend production build (`vite build`) and backend syntax checks (`node --check`). | `client/dist/**` (build output) |
| **2026-12-23** | Created `PROJECT_DETAILS.md` as the living project documentation and change log. | `PROJECT_DETAILS.md` |
| **2026-12-23** | Configured `server/.env` with MongoDB Atlas (`skillsync_ai` database) and generated JWT secrets; verified live Atlas connection (`ac-6i8aqca-shard-00-00.txmnrxe.mongodb.net`). | `server/.env` (gitignored), `PROJECT_DETAILS.md` |
| **2026-12-23** | Updated `AuthPage.jsx` to display specific Zod field validation error messages instead of generic `"Validation error"`. | `client/src/pages/AuthPage.jsx`, `PROJECT_DETAILS.md` |
| **2026-12-23** | Added Sinhala project overview section explaining what SkillSync AI does in `PROJECT_DETAILS.md`. | `PROJECT_DETAILS.md` |
| **2026-12-23** | Added `server/src/seed.js` to populate demo teammates, skill profiles, project, milestones, tasks, and comments for showcase/testing. | `server/src/seed.js`, `PROJECT_DETAILS.md` |

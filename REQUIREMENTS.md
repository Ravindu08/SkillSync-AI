# Software Requirements Specification (SRS): SkillSync AI

**Document Version:** 1.0  
**Status:** Draft — Pending Stakeholder Approval  
**Target Stack:** MongoDB Atlas, Express.js, React.js, Node.js, Tailwind CSS, JWT, Google Gemini API, Socket.IO, Recharts, dnd-kit  

---

## 1. Project Overview

**SkillSync AI** is a multi-tenant, intelligent team collaboration and project management platform built on the MERN stack. It enables software and cross-functional teams to plan projects, decompose work into milestones and tasks, match tasks to team members based on verified skills and current workload, collaborate in real time on interactive Kanban boards, track delivery metrics, and surface project risks early using AI.

### Core Architectural Principle: Human-in-the-Loop AI
SkillSync AI treats artificial intelligence as an **advisory copilot**, never an autonomous decision-maker. All AI-generated outputs—project plans, task breakdowns, assignee recommendations, and risk assessments—are presented as editable proposals with confidence indicators and rationale. A human user with appropriate permissions must explicitly review, modify, or approve any recommendation before it mutates project state.

---

## 2. Objectives

1. **Accelerate Project Kickoff:** Reduce the time required to turn a high-level project brief into a structured milestone and task plan using Gemini-powered decomposition.
2. **Optimize Skill-to-Task Alignment:** Eliminate manual guesswork in task assignment by matching task skill requirements against member skill profiles, proficiency levels, and active workload.
3. **Enable Seamless Real-Time Collaboration:** Keep distributed teams synchronized via live Kanban board updates, task-level comments, and instant notifications without manual page refreshes.
4. **Proactive Risk Visibility:** Continuously surface schedule bottlenecks, overloaded members, and dependency risks before deadlines slip.
5. **Enforce Strict Multi-Tenant Isolation:** Guarantee that all organizational data, AI prompts/responses, and real-time events are strictly scoped to the authenticated user's organization.

---

## 3. Problem Statement

Modern delivery teams—especially startups, agencies, and mid-sized engineering organizations—face recurring operational friction:
- **Planning Overhead:** Translating business goals into actionable tasks and realistic milestones is slow and inconsistent across project leads.
- **Misaligned Task Allocation:** Tasks are frequently assigned based on availability or habit rather than actual skill proficiency, leading to rework, delays, and uneven workload distribution.
- **Fragmented Context:** Planning, task tracking, team skill inventories, and risk reviews live in separate tools (spreadsheets, docs, chat, issue trackers), causing stale status reports.
- **Reactive Risk Management:** Schedule slippage, scope creep, and single-point-of-failure dependencies are usually discovered only after milestones are missed.

SkillSync AI unifies structured planning, skill-aware task routing, real-time execution, and predictive risk analysis into a single modular web application.

---

## 4. Target Users

| Persona | Description | Primary Needs |
| :--- | :--- | :--- |
| **Organization Owner / Admin** | Founder, CTO, or Operations Lead managing workspace billing, members, and governance. | Org setup, role management, cross-project visibility, security/access control. |
| **Project Manager / Tech Lead** | Leads delivery for one or more projects; owns timelines, scope, and team execution. | AI-assisted planning, skill-based assignment recommendations, risk alerts, analytics. |
| **Team Member (Contributor)** | Developer, Designer, QA, or Analyst executing assigned tasks. | Clear task priorities, Kanban workflow, real-time comments, maintaining their skill profile. |
| **Viewer / Stakeholder** | Client, executive, or observer needing read-only progress visibility. | Milestone tracking, analytics dashboards, and risk summaries without edit access. |

---

## 5. Roles & Access Control (RBAC)

All access control is enforced **per organization**. A user may belong to one or more organizations, with an explicit role assigned per organization membership.

| Capability / Resource | Org Owner | Admin | Project Manager | Member | Viewer |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Manage Organization Settings & Delete Org | Yes | No | No | No | No |
| Invite / Remove Members & Assign Org Roles | Yes | Yes | No | No | No |
| Create / Archive / Delete Projects | Yes | Yes | Yes (own/assigned) | No | No |
| Manage Project Members | Yes | Yes | Yes | No | No |
| Trigger AI Planning & Task Breakdown | Yes | Yes | Yes | No | No |
| Accept / Apply AI Assignment Recommendations | Yes | Yes | Yes | No | No |
| Create / Edit / Delete Tasks | Yes | Yes | Yes | Own/Assigned | No |
| Move Tasks on Kanban Board | Yes | Yes | Yes | Yes (project member) | No |
| Manage Own Skill Profile | Yes | Yes | Yes | Yes | No |
| Verify / Endorse Member Skills | Yes | Yes | Yes | No | No |
| Comment & Collaborate on Tasks | Yes | Yes | Yes | Yes | No |
| Trigger / Review AI Risk Analysis | Yes | Yes | Yes | Read-Only | Read-Only |
| View Project & Org Analytics | Yes | Yes | Yes | Project-scoped | Read-Only |

---

## 6. System Architecture Overview

SkillSync AI follows a **modular monolith** architecture for the backend API and a feature-based modular architecture for the React frontend, avoiding unnecessary microservices complexity while keeping domain boundaries clean.

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Client (React + Vite)                        │
│  Tailwind CSS │ dnd-kit (Kanban) │ Recharts (Analytics) │ Socket.IO  │
└───────────────────────────┬──────────────────────┬───────────────────┘
                            │ HTTPS (REST + JWT)   │ WSS (Socket.IO)
                            ▼                      ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  Express.js + Node.js Application                    │
│  ┌──────────────┐  ┌───────────────────┐  ┌───────────────────────┐  │
│  │ Auth & RBAC  │  │ Domain Modules    │  │ Socket.IO Gateway     │  │
│  │ Middleware   │  │ (Projects, Tasks, │  │ (Org/Project Rooms,   │  │
│  │ (JWT+Tenant) │  │  Skills, Teams)   │  │  Presence, Events)    │  │
│  └──────────────┘  └─────────┬─────────┘  └───────────────────────┘  │
│                              │                                       │
│                    ┌─────────▼─────────┐                             │
│                    │ AI Service Layer  │                             │
│                    │ (Prompt Builder,  │                             │
│                    │  JSON Validator,  │                             │
│                    │  Rate Limiter)    │                             │
│                    └─────────┬─────────┘                             │
└──────────────────────────────┼───────────────────────────────────────┘
                               │
              ┌────────────────┴────────────────┐
              ▼                                 ▼
┌───────────────────────────┐     ┌───────────────────────────────────┐
│   MongoDB Atlas (M10+)    │     │        Google Gemini API          │
│ (Multi-tenant collections │     │ (Structured JSON generation for   │
│  indexed by orgId)        │     │  planning, matching, risk engine) │
└───────────────────────────┘     └───────────────────────────────────┘
```

### Key Architectural Decisions
- **Modular Backend Structure:** `/modules/{auth, organizations, skills, projects, tasks, ai, notifications, analytics}` with clear `controller -> service -> repository/model` separation.
- **Strict Tenant Scoping:** Every database query for tenant-owned resources must include `organizationId` derived from the verified JWT/membership context—never trusted solely from request body parameters.
- **AI Abstraction Layer:** All Gemini API calls are routed through a dedicated `ai` service that enforces prompt templates, strict JSON schema validation, token budgets, and graceful fallbacks.

---

## 7. Detailed Module Specifications

### Module 1: User Authentication and Authorization
- **Purpose:** Securely authenticate users, issue scoped tokens, and enforce organization-level RBAC.
- **Functional Requirements:**
  - `FR-1.1`: Support email/password registration with email format validation, strong password policy (min 8 chars, mixed case, number), and password hashing (`bcrypt` or `argon2`).
  - `FR-1.2`: Issue short-lived JWT Access Tokens (e.g., 15 min) and HTTP-only, Secure, SameSite Refresh Tokens (e.g., 7 days) with refresh token rotation.
  - `FR-1.3`: Support password reset flow via time-limited signed tokens.
  - `FR-1.4`: Middleware must resolve the user's active `organizationId` and `role` on every protected request and reject cross-organization access with `403 Forbidden`.
  - `FR-1.5`: Support user logout (invalidating refresh token in DB).

### Module 2: Organization and Team Management
- **Purpose:** Manage multi-tenant workspaces, teams, invitations, and role assignments.
- **Functional Requirements:**
  - `FR-2.1`: Authenticated users can create an organization (automatically becoming `Owner`) or switch between organizations they belong to.
  - `FR-2.2`: Owners and Admins can invite members via email with a pre-assigned role (`Admin`, `Project Manager`, `Member`, `Viewer`) using expiring invite tokens.
  - `FR-2.3`: Owners/Admins can update member roles, deactivate/remove members, and create logical sub-teams (e.g., "Frontend", "Platform", "Design").
  - `FR-2.4`: Removing a member from an organization revokes access immediately and unassigns them from open tasks (flagging those tasks for reassignment).

### Module 3: Team Member Skill Profiles
- **Purpose:** Maintain structured, searchable skill inventories and capacity metadata for intelligent task matching.
- **Functional Requirements:**
  - `FR-3.1`: Each organization member has a skill profile containing:
    - Skills list: `{ skillName, category, proficiency (1-5: Beginner to Expert), yearsExperience, verifiedByManager (boolean) }`.
    - Weekly capacity (hours/week, default 40) and availability status (`Available`, `Busy`, `On Leave`).
  - `FR-3.2`: Members can add/update their own skills; Project Managers and Admins can endorse/verify skills.
  - `FR-3.3`: Normalize skill tags (case-insensitive matching + canonical tag suggestions, e.g., `React.js` / `React`).
  - `FR-3.4`: Compute real-time workload score per member based on total estimated hours / story points of active (`To Do`, `In Progress`, `In Review`) tasks vs. weekly capacity.

### Module 4: Project Creation and Management
- **Purpose:** Manage the lifecycle of projects within an organization.
- **Functional Requirements:**
  - `FR-4.1`: Authorized users can create projects with: title, description, goals, start date, target end date, priority, status (`Planning`, `Active`, `On Hold`, `Completed`, `Archived`), and assigned project members.
  - `FR-4.2`: Support project-level milestone management (title, description, due date, status).
  - `FR-4.3`: Archive completed or cancelled projects (read-only state) while retaining historical analytics.

### Module 5: AI Project Planning
- **Purpose:** Transform a natural-language project brief into a structured execution blueprint using Gemini.
- **Functional Requirements:**
  - `FR-5.1`: Users input project title, problem/goal description, target timeline, team size/roles, and optional constraints.
  - `FR-5.2`: Gemini generates a structured **Draft Project Plan** containing:
    - Executive summary & refined scope
    - Recommended phases & milestones with relative target dates
    - Suggested tech/skill domains required
    - Initial assumptions and potential bottlenecks
  - `FR-5.3`: The draft is presented in an interactive review UI where the Project Manager can edit, reorder, regenerate sections, or discard before clicking **"Approve & Apply Plan"**.
  - `FR-5.4`: No database project milestones are committed until explicit human approval.

### Module 6: AI Task Breakdown and Milestone Generation
- **Purpose:** Decompose project goals or individual milestones into granular, actionable tasks.
- **Functional Requirements:**
  - `FR-6.1`: Given a project or milestone context, Gemini generates a list of candidate tasks, each with:
    - Title, detailed description, acceptance criteria
    - Suggested priority (`Low`, `Medium`, `High`, `Critical`)
    - Estimated effort (hours or story points)
    - Required skills (`skillName`, minimum proficiency)
    - Suggested dependencies (predecessor task references)
  - `FR-6.2`: Users can select/deselect, edit fields, or split/merge generated tasks before committing them to the project's backlog/Kanban board.

### Module 7: Intelligent Task Assignment Recommendations
- **Purpose:** Recommend the best-suited team members for a task without auto-assigning critically.
- **Functional Requirements:**
  - `FR-7.1`: For any unassigned (or reassignment-pending) task, the system evaluates project members using a hybrid scoring approach:
    1. **Deterministic Pre-Filter & Score:** Skill overlap, proficiency match, availability status, and current active workload ratio.
    2. **Gemini Reasoning Layer:** Ranks top 3 candidates and generates a concise human-readable rationale (e.g., *"92% skill match on Node.js & MongoDB; currently at 60% capacity"*), plus warnings if a candidate is overloaded.
  - `FR-7.2`: Support single-task recommendation and batch recommendation (for newly generated task lists).
  - `FR-7.3`: Assignment only occurs when the Project Manager/Admin clicks **"Assign"** on a recommended candidate or manually selects another member.

### Module 8: Kanban Task Management
- **Purpose:** Provide an interactive, drag-and-drop task execution board powered by `dnd-kit`.
- **Functional Requirements:**
  - `FR-8.1`: Default board columns: `Backlog`, `To Do`, `In Progress`, `In Review`, `Done` (with support for custom column labels/WIP limits at the project level in future or configurable order).
  - `FR-8.2`: Drag-and-drop tasks across columns and reorder within columns using `dnd-kit` with keyboard accessibility and optimistic UI updates.
  - `FR-8.3`: Task detail drawer/modal supporting: title, description, assignee, milestone link, priority, due date, estimated vs. actual hours, required skill tags, checklist/subtasks, and activity log.
  - `FR-8.4`: Filtering and search by assignee, priority, milestone, skill tag, and due status.

### Module 9: Real-Time Team Collaboration
- **Purpose:** Synchronize board state and team communication instantaneously via Socket.IO.
- **Functional Requirements:**
  - `FR-9.1`: Live Kanban synchronization: when User A creates, edits, moves, or deletes a task, all other connected project members see the change in real time.
  - `FR-9.2`: Task-level threaded comments with `@mention` support (triggering notifications to mentioned members).
  - `FR-9.3`: Live project presence indicators showing which team members are currently viewing the project board.
  - `FR-9.4`: Typing indicators in task comment threads and conflict-safe optimistic updates (server timestamp/version check).

### Module 10: Notifications
- **Purpose:** Keep users informed of relevant events without overwhelming them.
- **Functional Requirements:**
  - `FR-10.1`: Generate in-app notifications for:
    - Task assigned / reassigned
    - `@mention` in a task comment
    - Task status changed on watched/assigned tasks
    - Approaching task/milestone deadline (e.g., within 24–48 hours)
    - High-severity AI risk alert detected
    - Organization invitation / role change
  - `FR-10.2`: Real-time delivery via Socket.IO to the user's personal notification channel (`user:<userId>`), plus persistent storage for offline catch-up.
  - `FR-10.3`: Users can mark individual notifications or all notifications as read, and filter by unread status.

### Module 11: AI Project Risk Analysis
- **Purpose:** Proactively identify delivery risks and recommend mitigation steps.
- **Functional Requirements:**
  - `FR-11.1`: Triggered on-demand by a Project Manager/Admin or on a configurable periodic schedule (e.g., daily digest for active projects).
  - `FR-11.2`: System aggregates anonymized/structured project telemetry: overdue tasks, blocked tasks, WIP overload per member, milestone burn rate, and unassigned high-priority tasks.
  - `FR-11.3`: Gemini analyzes telemetry and outputs structured **Risk Items**:
    - Risk Title & Category (`Schedule`, `Resource Overload`, `Skill Gap`, `Dependency Bottleneck`, `Scope Creep`)
    - Severity (`Low`, `Medium`, `High`, `Critical`) & Likelihood
    - Evidence (specific tasks/milestones/metrics)
    - Recommended Mitigation Actions (advisory)
  - `FR-11.4`: Project Managers can acknowledge, mark as mitigated, or dismiss risk items, maintaining a risk history log.

### Module 12: Project Analytics and Reporting
- **Purpose:** Visualize delivery health, team utilization, and skill coverage using Recharts.
- **Functional Requirements:**
  - `FR-12.1`: **Project Dashboard:**
    - Task distribution by status (Pie/Donut chart) and priority (Bar chart)
    - Milestone completion progress & burndown/burnup trend (Line/Area chart)
    - Overdue & blocked task counters
  - `FR-12.2`: **Team & Skill Utilization:**
    - Workload per member vs. weekly capacity (Horizontal Bar chart)
    - Organization skill coverage matrix / top skills vs. project demand gaps
  - `FR-12.3`: Exportable summary report (CSV/JSON or printable view) scoped to the user's organization/project permissions.

---

## 8. User Stories & Acceptance Criteria

### US-1: Organization Onboarding & RBAC
- **As an** Organization Owner, **I want to** create an organization and invite team members with specific roles, **so that** my team can collaborate in an isolated workspace.
- **Acceptance Criteria:**
  - Creating an org sets the creator as `Owner` and issues a scoped context.
  - Invited user receives an invite link; accepting it adds them to the org with the specified role.
  - A user in Org A receives `403 Forbidden` if attempting to access any resource ID belonging to Org B.

### US-2: Skill Profile Management
- **As a** Team Member, **I want to** list my technical skills with proficiency levels and weekly availability, **so that** I receive relevant task recommendations.
- **Acceptance Criteria:**
  - Member can add, edit, and remove skills (proficiency 1–5) and update weekly capacity.
  - Project Manager can toggle a "Verified" badge on a member's skill.
  - Updating capacity immediately recalculates the member's workload percentage.

### US-3: AI Project Planning & Task Breakdown
- **As a** Project Manager, **I want to** generate a draft milestone and task plan from a project brief using AI, **so that** I can kick off planning in minutes while retaining full editorial control.
- **Acceptance Criteria:**
  - Submitting a brief returns structured milestones and tasks within a loading state.
  - Generated items are clearly marked as **Draft / AI-Suggested** and are not visible on the active Kanban board until approved.
  - Manager can edit, delete, or add items before clicking "Approve & Create".

### US-4: Intelligent Task Assignment
- **As a** Project Manager, **I want to** see AI-ranked assignee recommendations with explanations, **so that** I can assign tasks to the right person without overloading anyone.
- **Acceptance Criteria:**
  - Clicking "Suggest Assignee" displays up to 3 ranked members with match score, skill alignment, current workload %, and AI rationale.
  - System never auto-assigns without user confirmation.
  - Confirming an assignment updates the task, recalculates workload, and sends a real-time notification to the assignee.

### US-5: Real-Time Kanban Execution
- **As a** Team Member, **I want to** drag tasks across Kanban columns and see teammates' updates instantly, **so that** the board always reflects current reality.
- **Acceptance Criteria:**
  - Dragging a card updates its status and position optimistically and persists via API.
  - Connected teammates on the same project board see the card move within < 500ms via Socket.IO.
  - If the API call fails, the card reverts to its previous position and displays an error toast.

### US-6: AI Risk Analysis
- **As a** Project Manager, **I want to** run an AI risk analysis on an active project, **so that** I can spot overloaded members or slipping milestones early.
- **Acceptance Criteria:**
  - Running analysis produces categorized risk cards with severity, supporting evidence, and suggested mitigations.
  - Manager can change a risk's status (`Open`, `Acknowledged`, `Mitigated`, `Dismissed`).
  - High/Critical risks trigger a notification to the Project Manager.

---

## 9. Core End-to-End Workflows

### 9.1 AI-Assisted Project Planning & Task Assignment Flow
```mermaid
flowchart LR
    A["PM Submits Project Brief"] --> B["Backend Builds Context & Calls Gemini API"]
    B --> C["Gemini Returns Structured JSON Plan"]
    C --> D["UI Displays Editable Draft Milestones & Tasks"]
    D --> E{"PM Approves?"}
    E -- "Edit / Regenerate" --> D
    E -- "Approve" --> F["Commit Milestones & Tasks to MongoDB"]
    F --> G["PM Requests Assignee Recommendations"]
    G --> H["Hybrid Scoring + Gemini Rationale"]
    H --> I["PM Reviews & Confirms Assignees"]
    I --> J["Tasks Assigned + Socket.IO Notifications"]
```

### 9.2 Real-Time Kanban Collaboration Flow
1. User opens Project Board -> React connects to Socket.IO with JWT -> Server verifies membership and joins room `project:<projectId>`.
2. User drags Task X from `To Do` to `In Progress` (`dnd-kit`).
3. Client applies optimistic state update and sends `PATCH /api/v1/tasks/:id/move` (with `expectedVersion` or timestamp).
4. Express validates RBAC & tenant ownership -> updates MongoDB -> emits `task:moved` to `project:<projectId>` (excluding or deduplicating for sender).
5. All other connected clients in `project:<projectId>` update their board state immediately.

---

## 10. AI Requirements & Guardrails (Google Gemini API)

1. **Advisory Only:** AI outputs must never directly mutate production data (no auto-creating projects, no auto-assigning tasks, no auto-deleting items).
2. **Structured Output Enforcement:** Use Gemini's structured JSON output / schema mode (`responseMimeType: "application/json"` with defined schema) and validate responses server-side (e.g., with `zod` or `ajv`) before returning to the client.
3. **Context Minimization & Privacy:** Send only necessary project/skill metadata to Gemini—strip PII such as user email addresses, passwords, or unrelated organization data. Use anonymized member IDs during prompt construction and map back to display names server-side.
4. **Rate Limiting & Cost Control:**
   - Per-organization and per-user rate limits on AI endpoints (e.g., max 20 planning/risk calls per hour per org).
   - Cache recent identical risk analysis or recommendation requests where project state has not changed.
5. **Graceful Degradation:** If the Gemini API is unavailable, times out (> 15s), or returns malformed output:
   - Task assignment falls back to the **deterministic skill-and-workload scoring engine** so users still receive ranked recommendations.
   - Planning and Risk Analysis return a clear, actionable retry message without crashing the UI.
6. **Auditability:** Log AI request metadata (`organizationId`, `userId`, `feature`, `latencyMs`, `tokenUsage`, `status`) for observability and cost tracking.

---

## 11. Real-Time Requirements (Socket.IO)

1. **Authentication:** Socket.IO handshake must authenticate the JWT Access Token; unauthenticated connections are rejected immediately.
2. **Room Isolation:**
   - `user:<userId>` — personal notifications and session events.
   - `org:<orgId>` — organization-wide member/project list updates.
   - `project:<projectId>` — Kanban board updates, task comments, and live presence (joined only after verifying user belongs to `orgId` and has access to `projectId`).
3. **Event Catalog (Core):**
   - `task:created`, `task:updated`, `task:moved`, `task:deleted`
   - `comment:added`, `comment:typing`
   - `presence:update` (active viewers on project board)
   - `notification:new`
   - `risk:alert`
4. **Resilience:** Client handles automatic reconnection with exponential backoff and re-fetches missed state on reconnect (`GET /projects/:id/board` or `GET /notifications?unread=true`).

---

## 12. MongoDB Data Requirements

All tenant-owned collections **must** include `organizationId` (indexed) to enforce strict data isolation.

### Core Collections

1. **`users`**
   - `_id`, `name`, `email` (unique), `passwordHash`, `avatarUrl`, `isActive`, `refreshTokenHash`, `createdAt`, `updatedAt`
2. **`organizations`**
   - `_id`, `name`, `slug` (unique), `ownerId` (ref `users`), `settings` (`aiQuotaLimit`, `defaultWeeklyCapacity`), `createdAt`, `updatedAt`
3. **`memberships`**
   - `_id`, `organizationId` (ref `organizations`), `userId` (ref `users`), `role` (`Owner | Admin | ProjectManager | Member | Viewer`), `teams` (`[String]`), `weeklyCapacityHours`, `availabilityStatus`, `joinedAt`
   - *Indexes:* `{ organizationId: 1, userId: 1 }` (unique)
4. **`skillProfiles`**
   - `_id`, `organizationId`, `userId`, `skills`: `[{ name, normalizedName, category, proficiency (1-5), yearsExperience, verifiedBy, verifiedAt }]`, `updatedAt`
   - *Indexes:* `{ organizationId: 1, userId: 1 }` (unique), `{ organizationId: 1, "skills.normalizedName": 1 }`
5. **`invitations`**
   - `_id`, `organizationId`, `email`, `role`, `tokenHash`, `invitedBy`, `expiresAt`, `status` (`Pending | Accepted | Revoked`)
   - *Indexes:* `{ tokenHash: 1 }`, TTL index on `expiresAt`
6. **`projects`**
   - `_id`, `organizationId`, `name`, `description`, `goals`, `status` (`Planning | Active | On Hold | Completed | Archived`), `priority`, `startDate`, `targetEndDate`, `leadId`, `memberIds` (`[ObjectId]`), `createdBy`, `createdAt`, `updatedAt`
   - *Indexes:* `{ organizationId: 1, status: 1 }`
7. **`milestones`**
   - `_id`, `organizationId`, `projectId`, `title`, `description`, `dueDate`, `status` (`Planned | In Progress | Completed`), `order`, `aiGenerated` (boolean), `createdAt`, `updatedAt`
   - *Indexes:* `{ organizationId: 1, projectId: 1 }`
8. **`tasks`**
   - `_id`, `organizationId`, `projectId`, `milestoneId` (optional), `title`, `description`, `status` (`Backlog | To Do | In Progress | In Review | Done`), `priority` (`Low | Medium | High | Critical`), `order` (float/int for column ordering), `assigneeId` (ref `users`, nullable), `requiredSkills`: `[{ normalizedName, minProficiency }]`, `estimatedHours`, `actualHours`, `dueDate`, `dependencies` (`[ObjectId]`), `subtasks`: `[{ title, completed }]`, `aiGenerated` (boolean), `version` (number for optimistic concurrency), `createdBy`, `createdAt`, `updatedAt`
   - *Indexes:* `{ organizationId: 1, projectId: 1, status: 1, order: 1 }`, `{ organizationId: 1, assigneeId: 1, status: 1 }`
9. **`comments`**
   - `_id`, `organizationId`, `projectId`, `taskId`, `authorId`, `content`, `mentions` (`[ObjectId]`), `createdAt`, `updatedAt`
   - *Indexes:* `{ organizationId: 1, taskId: 1, createdAt: 1 }`
10. **`notifications`**
    - `_id`, `organizationId`, `recipientId`, `type`, `title`, `message`, `entityType`, `entityId`, `isRead`, `createdAt`
    - *Indexes:* `{ organizationId: 1, recipientId: 1, isRead: 1, createdAt: -1 }`
11. **`riskAnalyses`**
    - `_id`, `organizationId`, `projectId`, `generatedBy` (`User | Scheduled`), `summary`, `risks`: `[{ title, category, severity, likelihood, evidence, mitigation, status (`Open | Acknowledged | Mitigated | Dismissed`) }]`, `createdAt`
    - *Indexes:* `{ organizationId: 1, projectId: 1, createdAt: -1 }`
12. **`aiLogs`**
    - `_id`, `organizationId`, `userId`, `feature` (`planning | breakdown | assignment | risk`), `model`, `latencyMs`, `status`, `createdAt`
    - *Indexes:* `{ organizationId: 1, createdAt: -1 }`

---

## 13. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Performance** | Standard REST API endpoints (CRUD, board fetch) should respond in `< 250ms` at p95. Real-time Socket.IO event propagation `< 500ms`. AI generation endpoints `< 15s` with streaming or clear progress indicators. |
| **Scalability** | Stateless Express API servers (JWT-based) capable of horizontal scaling; Socket.IO configured with a Redis adapter path when scaling beyond a single Node instance. |
| **Reliability & Availability** | Target 99.5% uptime for core task/Kanban workflows. MongoDB Atlas replica set for automatic failover. AI service failures must never block core CRUD or Kanban operations. |
| **Usability & Accessibility** | Responsive UI (desktop & tablet primary, mobile-friendly task views) built with Tailwind CSS. Kanban drag-and-drop must support keyboard navigation via `dnd-kit`. |
| **Maintainability** | Strict separation of concerns (routes, controllers, services, models), centralized error handling, environment-based config validation, and structured JSON logging. |

---

## 14. Security & Privacy Requirements

1. **Tenant Isolation:** Every API endpoint and Socket.IO room join must verify that the requested resource's `organizationId` matches the user's active membership.
2. **Authentication & Session Security:**
   - Passwords hashed with `bcrypt` (cost factor ≥ 12) or `argon2id`.
   - Refresh tokens stored hashed in MongoDB and transmitted in `HttpOnly`, `Secure`, `SameSite=Strict` cookies.
3. **API Hardening:**
   - Input validation & sanitization on all endpoints (`zod` or `joi`) to prevent NoSQL injection (`$where`, operator injection) and XSS.
   - `helmet` security headers, strict CORS allowlist, and Express rate limiting (stricter on auth and AI endpoints).
4. **AI Data Privacy:**
   - Do not send user PII (emails, passwords, tokens) to Gemini API.
   - Never store raw sensitive credentials in `aiLogs`.
5. **Auditability:** Record key security and governance actions (role changes, member removals, org deletions, AI plan approvals) with actor ID and timestamp.

---

## 15. MVP Scope vs. Future Enhancements

### Phase 1: MVP Scope
- JWT Auth + Multi-tenant Organization & RBAC (Owner, Admin, PM, Member, Viewer).
- Member Skill Profiles (skills, proficiency, capacity, PM verification).
- Project & Milestone CRUD.
- AI Project Planning & Task Breakdown (Gemini structured JSON + human approval flow).
- Intelligent Task Assignment Recommendations (hybrid deterministic + Gemini rationale).
- Interactive Kanban Board (`dnd-kit`) with real-time sync (`Socket.IO`).
- Task Comments with `@mentions` + In-App Notifications.
- AI Project Risk Analysis (on-demand) + Project Analytics Dashboard (`Recharts`).

### Phase 2+: Future Enhancements
- OAuth2 / SSO (Google, GitHub, SAML) for enterprise onboarding.
- Automated daily/weekly scheduled AI risk digests + email/Slack/Teams webhook notifications.
- Time tracking & sprint velocity / burndown forecasting across multiple sprints.
- GitHub / GitLab integration (linking PRs and commits to SkillSync tasks).
- Custom Kanban columns, WIP limits, and automation rules.
- Multi-instance horizontal scaling with Socket.IO Redis Adapter and background job queue (BullMQ).

---

## 16. Technical Constraints & Assumptions

1. **Technology Stack:** Strictly MERN (`MongoDB Atlas`, `Express.js`, `React.js`, `Node.js`) with `Tailwind CSS`, `JWT`, `Google Gemini API`, `Socket.IO`, `Recharts`, and `dnd-kit`.
2. **Environment & Secrets:** API keys (`GEMINI_API_KEY`, `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`) must be managed via environment variables and never committed to source control.
3. **LLM Variability:** Gemini API responses are non-deterministic; therefore, strict schema validation and deterministic fallback logic are mandatory for production reliability.
4. **Single-Region Deployment Assumption (MVP):** Initial deployment assumes a single Node.js backend service + MongoDB Atlas cluster; Redis adapter for Socket.IO is deferred until horizontal scaling is required.

---

*End of Software Requirements Specification. Awaiting your approval to proceed to system design/implementation.*

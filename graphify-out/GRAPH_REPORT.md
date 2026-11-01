# Graph Report - sauna-management-system  (2026-10-30)

## Corpus Check
- Corpus is ~15,662 words - fits in a single context window. You may not need a graph.

## Summary
- 260 nodes · 540 edges · 20 communities
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.83)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- React UI & Shared Components
- Backend Dependencies & Config
- Frontend Dependencies & Config
- API Client & Page Controllers
- Database Seeding & Demo Data
- Express Server & Route Wiring
- Rederive Skill Scripts
- Rederive Skill Concepts & Design
- Membership Route & DB Access
- Alert Service & Notification Engine
- Dashboard & Company Profile Routes
- Sessions Route & Check-in Logic
- SQLite Schema & DB Initialization
- Root Package Manifest
- Membership Expiry & Quota Service
- Alerts API Route
- Equipment API Route
- Members API Route
- Tasks API Route
- Transactions API Route

## God Nodes (most connected - your core abstractions)
1. `request()` - 35 edges
2. `getDb()` - 27 edges
3. `useResource()` - 20 edges
4. `formatDate()` - 17 edges
5. `react` - 12 edges
6. `lucide-react` - 12 edges
7. `express` - 11 edges
8. `Guests()` - 11 edges
9. `createAlert()` - 10 edges
10. `PageHeader()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `rederive SKILL.md` --conceptually_related_to--> `Sauna Management System (App)`  [INFERRED]
  .agents/skills/rederive/SKILL.md → frontend/index.html
- `updateExpiredMemberships()` --calls--> `getDb()`  [EXTRACTED]
  backend/src/services/membershipService.js → backend/src/database.js
- `getRevenueSummary()` --calls--> `getDb()`  [EXTRACTED]
  backend/src/services/transactionService.js → backend/src/database.js
- `getMemberActiveMembership()` --calls--> `getDb()`  [EXTRACTED]
  backend/src/services/membershipService.js → backend/src/database.js
- `logTransaction()` --calls--> `getDb()`  [EXTRACTED]
  backend/src/services/transactionService.js → backend/src/database.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Rederive Workflow: skill, subagent, and decision map collaborate to teach codebase design via Socratic method** — _agents_skills_rederive_skill_md_rederive_skill, _agents_skills_rederive_skill_md_background_subagent, _agents_skills_rederive_skill_md_decision_map, _agents_skills_rederive_skill_md_socratic_questioning [EXTRACTED 1.00]

## Communities (20 total, 0 thin omitted)

### Community 0 - "React UI & Shared Components"
Cohesion: 0.28
Nodes (22): EmptyState(), ErrorState(), formatDate(), formatMoney(), LoadingState(), localDate(), Metric(), Notice() (+14 more)

### Community 1 - "Backend Dependencies & Config"
Cohesion: 0.07
Nodes (27): allowScripts, better-sqlite3@13.0.3, dependencies, better-sqlite3, cors, date-fns, express, node-cron (+19 more)

### Community 2 - "Frontend Dependencies & Config"
Cohesion: 0.07
Nodes (25): dependencies, axios, lucide-react, react, react-dom, react-router-dom, recharts, devDependencies (+17 more)

### Community 3 - "API Client & Page Controllers"
Cohesion: 0.11
Nodes (25): Sidebar(), request(), runAction(), CompanyProfile(), chooseLogo(), saveProfile(), resizeLogo(), Equipment() (+17 more)

### Community 4 - "Database Seeding & Demo Data"
Cohesion: 0.10
Nodes (17): { createAlert }, db, eqInsert, equipment, { getDb, uuidv4 }, { logTransaction }, memberInsert, members (+9 more)

### Community 5 - "Express Server & Route Wiring"
Cohesion: 0.11
Nodes (17): alertService, alertsRouter, app, companyProfileRouter, cors, cron, dashboardRouter, equipmentRouter (+9 more)

### Community 6 - "Rederive Skill Scripts"
Cohesion: 0.15
Nodes (9): lines(), Summarize a repo's code structure for when its history is too thin to read…, read(), collections, json, os, re, subprocess (+1 more)

### Community 7 - "Rederive Skill Concepts & Design"
Cohesion: 0.18
Nodes (10): Background Subagent (map builder), Decision Map (map.md), First Principles Design Learning, Rederive Log (log.md), rederive SKILL.md, Socratic Questioning Method, history.sh script, Inter Font (Google Fonts) (+2 more)

### Community 8 - "Membership Route & DB Access"
Cohesion: 0.22
Nodes (9): backend_src_database_uuidv4, { createAlert }, express, { getDb, uuidv4 }, { logTransaction }, router, { getDb, uuidv4 }, getRevenueSummary() (+1 more)

### Community 9 - "Alert Service & Notification Engine"
Cohesion: 0.44
Nodes (9): getDb(), createAlert(), { getDb, uuidv4 }, nodemailer, sendExpiryAlerts(), sendHourlySessionReminders(), sendOwnerDailySummary(), sendUpcomingSessionReminders() (+1 more)

### Community 10 - "Dashboard & Company Profile Routes"
Cohesion: 0.22
Nodes (7): express, { getDb }, router, express, { getDb }, router, express

### Community 11 - "Sessions Route & Check-in Logic"
Cohesion: 0.25
Nodes (6): { createAlert, sendClientEmail }, express, { getDb, uuidv4 }, { logTransaction }, router, sendClientEmail()

### Community 12 - "SQLite Schema & DB Initialization"
Cohesion: 0.29
Nodes (6): Database, DB_PATH, initSchema(), path, { v4: uuidv4 }, ref_path

### Community 13 - "Root Package Manifest"
Cohesion: 0.33
Nodes (5): name, private, scripts, dev, dev:backend

### Community 14 - "Membership Expiry & Quota Service"
Cohesion: 0.50
Nodes (4): { getDb }, getMemberActiveMembership(), hasSessionsRemaining(), updateExpiredMemberships()

### Community 15 - "Alerts API Route"
Cohesion: 0.50
Nodes (3): express, { getDb, uuidv4 }, router

### Community 16 - "Equipment API Route"
Cohesion: 0.50
Nodes (3): express, { getDb, uuidv4 }, router

### Community 17 - "Members API Route"
Cohesion: 0.50
Nodes (3): express, { getDb, uuidv4 }, router

### Community 18 - "Tasks API Route"
Cohesion: 0.50
Nodes (3): express, { getDb, uuidv4 }, router

### Community 19 - "Transactions API Route"
Cohesion: 0.50
Nodes (3): express, { getDb, uuidv4 }, router

## Knowledge Gaps
- **116 isolated node(s):** `history.sh script`, `name`, `version`, `description`, `main` (+111 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 134 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `getDb()` connect `Alert Service & Notification Engine` to `Database Seeding & Demo Data`, `Express Server & Route Wiring`, `Membership Route & DB Access`, `Dashboard & Company Profile Routes`, `Sessions Route & Check-in Logic`, `SQLite Schema & DB Initialization`, `Membership Expiry & Quota Service`, `Alerts API Route`, `Equipment API Route`, `Members API Route`, `Tasks API Route`, `Transactions API Route`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Why does `express` connect `Dashboard & Company Profile Routes` to `Backend Dependencies & Config`, `Express Server & Route Wiring`, `Membership Route & DB Access`, `Sessions Route & Check-in Logic`, `Alerts API Route`, `Equipment API Route`, `Members API Route`, `Tasks API Route`, `Transactions API Route`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Why does `request()` connect `API Client & Page Controllers` to `React UI & Shared Components`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **What connects `history.sh script`, `name`, `version` to the rest of the system?**
  _116 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Backend Dependencies & Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._
- **Should `Frontend Dependencies & Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._
- **Should `API Client & Page Controllers` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
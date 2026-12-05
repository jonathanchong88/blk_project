# Reusable Trello Ticket Prompt Template (`PS-XXX`)

Copy the prompt block below into a new chat and replace `PS-XXX`, the Trello link, Figma frame/SVG, and scope for each ticket.

---

```markdown
# Ticket Implementation Plan Request — PS-XXX

## 1. Context & References
- **Repo / Branch:** `jonathanchong88/blk_project` (`develop`)
- **Product:** Power Station (活力站) — Pure Web & PWA (no native iOS/Android)
- **Trello Ticket:** <https://trello.com/c/XXXXXXXX> (`[P0/P1] PS-XXX: <Ticket Title> — <Estimate>`)
- **Figma Design:** https://www.figma.com/design/xbTDzMfUd6DVSRREu2kJUj/blk-project?node-id=0-1&t=GSyxb3IDJHWwvvkB-1 (Frame: `<Figma Frame Name>`, SVG: `figma-export/svg/<file>.svg`)

## 2. Objective & Scope
Implement **PS-XXX** — <1-sentence summary of the ticket>:
1. **Client Mode (`/*`)** *(if applicable)*:
   - <Feature / UI requirement 1>
   - <Feature / UI requirement 2>
2. **Church Admin Studio (`/studio/*`)** *(if applicable)*:
   - <Studio view / workflow requirement 1>
   - <Role-gating: `admin` / `editor` / `developer`>
3. **Backend / API / Schema** *(choose one)*:
   - Zero backend or database schema changes in this ticket. *(or list specific endpoints/migrations)*
4. **Bilingual & Design System**:
   - Use Power Station CSS tokens (`--ps-orange`, `--ps-charcoal`, `--ps-gold`, etc.) in `frontend/src/App.css`.
   - Add EN / 简体中文 translations in `frontend/src/i18n.js`.

## 3. Guardrails & Constraints
- **Do NOT write or modify code yet.** Inspect the codebase first and present a step-by-step implementation plan for my approval.
- Keep changes tightly scoped to **PS-XXX** (do not implement other tickets).
- Preserve all existing routes, redirects, and passing unit tests (`cd frontend && npm test`).

## 4. Expected Plan Output (Before Coding)
Please inspect the relevant frontend/backend files and `figma-export/svg/<file>.svg`, then reply with:
1. **Architecture & Data Flow** (routes, components, API endpoints / state flow).
2. **File-by-File Change List** (new files to create vs existing files to update).
3. **Role-Gating, Auth & Edge Cases** (logged out, pending approval, regular member, admin/editor/developer, error/empty states).
4. **Unit Test Plan** (Vitest + React Testing Library test cases to add under `frontend/src/__tests__/psXXX-*.test.jsx`).
5. **Verification Checklist** (`npm test`, `npm run build`, `390×844` Client PWA check, `1440×900` Studio check, EN/中文 check).

Stop after presenting the plan and wait for my "proceed" before making edits.
```

---

## Quick SVG Reference (`PS-101`–`PS-106`)

| Ticket | Focus | Figma SVG Export(s) |
| --- | --- | --- |
| **PS-101** | Two-Mode Shell Split (`/*` + `/studio/*`) | `figma-export/svg/00-design-system.svg` |
| **PS-102** | Events & QR Check-In | `figma-export/svg/01b-pwa-events-qr.svg`, `figma-export/svg/02c-studio-qr-scanner.svg` |
| **PS-103** | Teaching Hub & Content CMS | `figma-export/svg/01c-pwa-teaching.svg`, `figma-export/svg/02d-studio-content-cms.svg` |
| **PS-104** | Worship & Rehearsal Planner | `figma-export/svg/01a-pwa-home.svg`, `figma-export/svg/02b-studio-worship-planner.svg` |
| **PS-105** | Gallery & Studio Overview / Approvals | `figma-export/svg/01d-pwa-gallery.svg`, `figma-export/svg/02a-studio-overview-approvals.svg` |
| **PS-106** | Connect, Next-Step CRM & Web Push | `figma-export/svg/01e-pwa-connect-salvation.svg`, `figma-export/svg/02e-studio-crm-push.svg` |

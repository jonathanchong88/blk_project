---
name: ps-ticket-workflow
description: >-
  Plans, implements, and tests Power Station (活力站) Trello tickets (PS-101 through PS-106 and future PS-XXX tickets) in the blk_project repository. Use when the user references a PS-XXX ticket, shares a Power Station Trello card, asks to plan or implement a Power Station feature, or asks to generate a ticket prompt for blk_project.
---

# Power Station (`PS-XXX`) Ticket Workflow

Follow this workflow whenever working on a Power Station (`PS-XXX`) Trello ticket in `jonathanchong88/blk_project`.

## 1. Product & Architecture Context
- **Product:** Power Station (活力站) — Pure Web & PWA for LCMS Balakong (no native iOS/Android).
- **Two-Mode Architecture:**
  - **Client Mode (`/*`)** — Mobile-first PWA shell (`390×844` target, `ClientShell` + `TopBar` + 5-tab `BottomTabBar`: `Home`, `Events`, `Teaching`, `Gallery`, `Connect`).
  - **Church Admin Studio (`/studio/*`)** — Desktop dashboard (`1440×900` target, `StudioShell` + `#1A1A1A` `Sidebar`: `Overview`, `Worship`, `QR Scanner`, `CMS`, `CRM & Push` + `Open Client PWA (/*)`).
  - **Role-Gating:** Studio routes and the Client top-bar `Studio` pill are restricted to approved users with role in `['admin', 'editor', 'developer']` (`STUDIO_ROLES` in `frontend/src/components/ProtectedRoute.jsx`). Unauthorized users redirect to `/`.
- **Design Tokens & i18n:**
  - Use Power Station CSS custom properties in `frontend/src/App.css` (`--ps-orange: #FE5708`, `--ps-charcoal: #1A1A1A`, `--ps-gold: #B87D00`, `--ps-gold-glow: #F5C842`, `--ps-blue: #007BFF`, `--ps-surface: #F8F9FA`, `--ps-success: #16A34A`, `--ps-danger: #FF4757`, `--ps-purple: #7C3AED`).
  - Add bilingual (`en` and `zh`) keys to `frontend/src/i18n.js` for all user-facing strings.

## 2. Trello Ticket & Figma SVG Reference Map

Always fetch the target Trello card with `trelloReadCard` (`action: "get"`) before planning so the exact scope and acceptance criteria come directly from Trello.

| Ticket | Trello Card | Figma SVG Export(s) |
| --- | --- | --- |
| `PS-101` | [Two-Mode Shell Split (`/*` + `/studio/*`)](https://trello.com/c/62ouTmcz) | `figma-export/svg/00-design-system.svg` |
| `PS-102` | [Client PWA Home (`/`) Refresh](https://trello.com/c/8BDSDgEx) | `figma-export/svg/01a-pwa-home.svg` |
| `PS-103` | [Events 1-Tap RSVP + Member QR Pass (`/events`)](https://trello.com/c/NEtzxv04) | `figma-export/svg/01b-pwa-events-qr.svg` |
| `PS-104` | [Studio Browser QR Check-In Scanner (`/studio/scanner`)](https://trello.com/c/1VLGRHs1) | `figma-export/svg/02c-studio-qr-scanner.svg` |
| `PS-105` | [Mount Existing Admin Tools in `/studio/*`](https://trello.com/c/EgJSUnq1) | `figma-export/svg/02a-studio-overview-approvals.svg`, `02b`, `02d`, `02e` |
| `PS-106` | [Wire Remaining Client Tabs + Mobile QA & Deploy](https://trello.com/c/6NuiyXo2) | `figma-export/svg/01c-pwa-teaching.svg`, `01d-pwa-gallery.svg`, `01e-pwa-connect-salvation.svg` |
| `PS-107` | [Teaching Hub (`/teaching`) & Studio Content CMS (`/studio/cms`)](https://trello.com/c/44NbNDJw) | `figma-export/svg/01c-pwa-teaching.svg`, `figma-export/svg/02d-studio-content-cms.svg` |
| `PS-201` | [Next-Step Connect Hub (`/connect`) & Studio CRM Pipeline (`/studio/crm`)](https://trello.com/c/QvoaBKvm) | `figma-export/svg/01e-pwa-connect-salvation.svg`, `figma-export/svg/02e-studio-crm-push.svg` |
| `PS-202` | [Studio PWA Web Push Composer & Broadcast API (`/studio/crm`)](https://trello.com/c/iXopIG5C) | `figma-export/svg/02e-studio-crm-push.svg` |
| `PS-203` | [Worship & Rehearsal Planner Polish + Serving RSVP & Push Notify (`/studio/worship` + `/`)](https://trello.com/c/gBDYtEnG) | `figma-export/svg/02b-studio-worship-planner.svg`, `figma-export/svg/01a-pwa-home.svg` |
| `PS-204` | [Google Drive Photo Albums (`/gallery`) & Studio CMS News/Albums Tabs (`/studio/cms`)](https://trello.com/c/a4JoKj18) | `figma-export/svg/01d-pwa-gallery.svg`, `figma-export/svg/02d-studio-content-cms.svg` |
| `PS-205` | [Studio Overview Approvals Polish, PWA Installability & Phase 2 E2E QA](https://trello.com/c/ZPvGr0TL) | `figma-export/svg/02a-studio-overview-approvals.svg` |
| `PS-301` | [Member Self-Service Profile Hub (`/profile`)](https://trello.com/c/LLmo1kxB) | `figma-export/svg/00-design-system.svg`, `01b-pwa-events-qr.svg` |
| `PS-302` | [Studio Attendance & Ministry Analytics + Event Roster CSV Export (`/studio/overview` & `/studio/scanner`)](https://trello.com/c/V58QdkMe) | `figma-export/svg/02a-studio-overview-approvals.svg`, `02c-studio-qr-scanner.svg` |
| `PS-303` | [Interactive Sermon Notes, Bookmarks & Worship Chord Transposer (`/teaching` & `/worship/songs/:id`)](https://trello.com/c/wo3Cp0Kl) | `figma-export/svg/01c-pwa-teaching.svg` |
| `PS-304` | [Push Broadcast History, Templates & CRM Follow-Up Email Trigger (`/studio/crm`)](https://trello.com/c/AkgwI71W) | `figma-export/svg/02e-studio-crm-push.svg` |
| `PS-305` | [Role-Gating Hardening, Backend API Test Suite & Phase 3 Production QA](https://trello.com/c/lyfY7ges) | `figma-export/svg/00-design-system.svg`–`02e-studio-crm-push.svg` |
| `PS-605` | [Reusable Post-Run Workflow Trello API Callback](https://trello.com/c/GUPloIK2) | *(automation script, no UI)* |

## 3. Plan-First Procedure (Before Writing Code)

Unless the user explicitly asks to skip planning and code immediately:

1. **Inspect** the Trello card (`trelloReadCard`), matching `figma-export/svg/*.svg`, `frontend/src/App.jsx`, `frontend/src/App.css`, `frontend/src/i18n.js`, affected components, and (if in scope) `backend/` routes/models.
2. **Present a structured implementation plan** with these 5 sections:
   1. **Architecture & Data Flow** (Client `/*` vs Studio `/studio/*` routes, state/API flow, legacy redirects preserved).
   2. **File-by-File Change List** (new files to create vs existing files to update).
   3. **Role-Gating, Auth & Edge Cases** (logged out, `profileLoading`, pending approval, regular member, `admin`/`editor`/`developer`, empty/error states).
   4. **Unit Test Plan** (Vitest + React Testing Library cases under `frontend/src/__tests__/psXXX-*.test.jsx`).
   5. **Verification Checklist** (`npm test`, `npx vite build`, `390×844` Client check, `1440×900` Studio check, EN/中文 check).
3. **Stop and wait** for user approval ("proceed") button before editing files.

## 4. Implementation & Unit Testing Rules
- Keep changes tightly scoped to the requested `PS-XXX` ticket.
- Preserve all existing routes, legacy redirects (`/salvation` → `/connect`, `/activities` → `/gallery`, `/worship/songs` → `/teaching`, `/users` → `/studio/overview`, `/salvation/admin` → `/studio/crm`), and existing tests.
- Add unit tests for the ticket under `frontend/src/__tests__/psXXX-<slug>.test.jsx` using Vitest and `@testing-library/react` (see `frontend/src/__tests__/ps101-shell-split.test.jsx` as the reference pattern).

## 5. Verification & Post-Implementation Testing Steps

Before finishing any ticket implementation, run the automated suite and always include a concise, ticket-specific **"How to Test"** guide in your summary:

1. **Automated Unit Tests & Production Build:**
   ```bash
   cd frontend && npm test && npx vite build
   ```
   Both the full Vitest suite and the production Vite build must pass with zero errors.

2. **Local Full-Stack Startup (for Manual E2E):**
   - Start backend: `cd backend && npm run dev` (ensure required `.env` keys such as Supabase and `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` are configured).
   - Start frontend: `cd frontend && npm run dev` (with `VITE_API_URL=http://localhost:5001` and `VITE_VAPID_PUBLIC_KEY` if testing Web Push).

3. **Client PWA Flow (`390×844` Mobile Viewport):**
   - Walk through the ticket's user-facing route(s) on `/*`, test primary interactive flows (forms, RSVPs, QR pass, modals, or push bell), and verify zero horizontal overflow or console errors.

4. **Admin Studio Flow (`1440×900` Desktop Viewport):**
   - Log in as an approved `admin` / `editor` / `developer`, test the ticket's `/studio/*` view(s), confirm live API persistence across page refresh, and verify legacy deep-link redirects.

5. **Role-Gating & Bilingual (EN / 中文) Checks:**
   - Verify logged-out users or regular `member` accounts are redirected to `/` on `/studio/*` routes and receive `401` / `403` on protected backend endpoints.
   - Toggle **中文 / EN** in TopBar and Studio Header to confirm all new UI strings switch cleanly.

## 6. Generating a Reusable Ticket Prompt

If the user asks to draft a Trello prompt for another `PS-XXX` ticket, base it on [docs/trello-ticket-prompt-template.md](../../../docs/trello-ticket-prompt-template.md) and pre-fill the ticket ID, Trello link, Figma SVG(s), and scoped requirements.

## 7. Post-Run Trello Callback Workflow (`PS-605`)

After completing a ticket, run `.agents/workflows/post-run-trello-callback.py` via `run_workflow` to verify tests, post a summary comment, and move the card:

```python
# Dry-run preview (default — resolves ARIs, does NOT mutate Trello)
run_workflow(
    ScriptPath="/Users/jonathan/Documents/church/blk_project/.agents/workflows/post-run-trello-callback.py",
    Description="Verify PS-605 and preview Trello callback",
    Args={
        "ticket_id": "PS-605",
        "card_url": "https://trello.com/c/GUPloIK2",
        "target_list": "Ready for Review",
        "dry_run": True,
        "run_tests": True,
    },
)

# Live mode — posts summary comment and moves card ONLY when all tests pass
Args={
    "ticket_id": "PS-605",
    "card_url": "https://trello.com/c/GUPloIK2",
    "target_list": "Ready for QA",
    "dry_run": False,
    "run_tests": True,
}
```

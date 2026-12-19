# Online Giving / 奉献 (DuitNow QR & Bank Info) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a bilingual Online Giving page (`/giving`) with DuitNow QR, copyable fund bank accounts, and optional offering receipt submission, paired with a role-gated Admin Studio manager (`/studio/giving`) to configure QR/bank details and verify receipts.

**Architecture:** Reuses Supabase's existing `site_settings` table (`ps_giving_config` and `ps_giving_receipts`) for zero-migration persistence, matching the `salvation/commitments.js` pattern. Reuses `backend/lib/googleDrive.js` (adding `giving: 'Giving'` to `STRUCTURED_AUTO_FOLDERS`) to store DuitNow QR images and uploaded receipt files (JPEG/PNG/WebP/PDF, ≤10 MB), streamed through `/api/image?id=...`. Keeps `BottomTabBar` unchanged at 5 tabs and links `/giving` from `Home.jsx` and `Connect` (`Salvation.jsx`).

**Tech Stack:** Next.js 14 API Routes (`backend/`), Supabase (`site_settings`), Google Drive API proxy (`googleapis`), Vite + React + React Router (`frontend/`), `i18next` (EN / 简体中文), `lucide-react`, `node --test` + SWC (backend tests), Vitest + `@testing-library/react` (frontend tests).

**Spec:** User selected "1. Online Giving / 奉献 (DuitNow QR & Bank Info)" in the 2026-12-19 brainstorming session (no separate spec file yet; requirements are captured verbatim in Global Constraints below).

## Global Constraints

- Pure Web & PWA dual-shell (`/*` Client Mode at `390×844` + `/studio/*` Admin Studio at `1440×900`); no payment gateway SDKs or native apps.
- Zero new database migrations required: persist config and receipts in `site_settings` under `ps_giving_config` and `ps_giving_receipts`.
- Public reads allowed **only** for `GET /api/giving/config`; `PUT /api/giving/config`, `GET /api/giving/receipts`, and `PATCH /api/giving/receipts` require `requireRole(STUDIO_ROLES)` (`401` logged out, `403` non-studio/unapproved).
- Receipt upload (`POST /api/giving/receipts`) allows both guests and signed-in members; accepts optional `receiptFile` data URL (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`, decoded size ≤ 10 MB) and rejects disallowed types/oversized payloads with `400`.
- All user-facing strings must have both `en` and `zh` keys in `frontend/src/i18n.js`; use Power Station CSS tokens (`--ps-orange`, `--ps-charcoal`, `--ps-gold`, `--ps-surface`, `--ps-success`, `--ps-danger`, `--ps-border`); zero browser `alert()` calls.
- Do not modify existing `BottomTabBar` 5-tab structure; preserve all existing passing tests (`cd backend && npm test` and `cd frontend && npm test && npx vite build`).

## Review Focus

1. **Disallowed or oversized receipt upload** (e.g. `.html`/`.svg` data URL or >10 MB payload on `POST /api/giving/receipts`): must return `400` without touching Google Drive or saving a receipt row.
2. **Invalid or missing `amount_myr` / `fund`** (e.g. negative, `0`, `NaN`, or unknown fund ID on `POST /api/giving/receipts`): must return `400` with a clear field error; Client form blocks submit with inline error.
3. **Unconfigured `ps_giving_config` on first launch** (`site_settings` returns `PGRST116`): `GET /api/giving/config` must return `200` with the safe default config structure (`{ intro_en, intro_zh, duitnow_qr_url: '', duitnow_label: '', accounts: [] }`), never `404` or `500`.
4. **Clipboard API unavailable or rejected** (non-HTTPS mobile WebView / old browser when tapping Copy Account Number): `Giving.jsx` must handle rejected `navigator.clipboard.writeText` gracefully without crashing or throwing an unhandled rejection.
5. **CSV formula injection & Chinese names in receipt export** (`donor_name` starting with `=`, `+`, `-`, `@` or containing CJK/commas): CSV export helper must prepend UTF-8 BOM `\uFEFF`, quote cells safely, and neutralize leading formula characters.

---

### File Structure

- **Modify:** `backend/lib/googleDrive.js` — add `giving: 'Giving'` to `STRUCTURED_AUTO_FOLDERS`.
- **Create:** `backend/lib/givingStore.js` — pure defaults, validators, Drive receipt upload helper, and `site_settings` read/write helpers for `ps_giving_config` and `ps_giving_receipts`.
- **Create:** `backend/pages/api/giving/config.js` — `GET` (public) and `PUT` (`STUDIO_ROLES`) for DuitNow QR & bank account config.
- **Create:** `backend/pages/api/giving/receipts.js` — `POST` (public/member optional slip submission), `GET` (`STUDIO_ROLES`), `PATCH` (`STUDIO_ROLES` verify/notes).
- **Create:** `backend/tests/giving-api.test.js` — `node --test` tests covering config defaults, RBAC guards, receipt validation, upload filtering, and verification flow.
- **Create:** `frontend/src/utils/givingCsv.js` — pure UTF-8 CSV builder with formula-injection neutralization.
- **Create:** `frontend/src/components/Giving.jsx` — Client Mode `/giving` page (DuitNow QR, fund filter chips, copyable bank accounts, collapsible receipt submission form).
- **Create:** `frontend/src/components/StudioGiving.jsx` — Admin Studio `/studio/giving` view (QR & Bank Settings tab + Submitted Receipts verification & CSV export tab).
- **Modify:** `frontend/src/i18n.js` — add `giving.*` and `studio.giving` keys in `en` and `zh`.
- **Modify:** `frontend/src/App.css` — add `.giving-*` and `.studio-giving-*` styles using `--ps-*` tokens.
- **Modify:** `frontend/src/App.jsx`, `frontend/src/components/Sidebar.jsx`, `frontend/src/components/Home.jsx`, `frontend/src/components/Salvation.jsx` — wire `/giving`, `/studio/giving`, Studio sidebar nav item, and Client quick links.
- **Create:** `frontend/src/__tests__/giving-client.test.jsx` — Vitest tests for `/giving`.
- **Create:** `frontend/src/__tests__/giving-studio.test.jsx` — Vitest tests for `/studio/giving` and `givingCsv.js`.

---

### Task 1: Backend Giving Store, Drive Folder & API Routes

**Files:**
- Modify: `backend/lib/googleDrive.js`
- Create: `backend/lib/givingStore.js`
- Create: `backend/pages/api/giving/config.js`
- Create: `backend/pages/api/giving/receipts.js`
- Test: `backend/tests/giving-api.test.js`

**Interfaces:**
- Produces:
  - `STRUCTURED_AUTO_FOLDERS.giving = 'Giving'` in `backend/lib/googleDrive.js`
  - `DEFAULT_GIVING_CONFIG`: `{ intro_en: string, intro_zh: string, duitnow_qr_url: string, duitnow_label: string, accounts: Array<{ id: string, fund: 'general' | 'missions' | 'building', bank_name: string, account_name: string, account_number: string, notes: string }> }`
  - `GET /api/giving/config` → `200` with `DEFAULT_GIVING_CONFIG` shape (merged with `site_settings.ps_giving_config`)
  - `PUT /api/giving/config` (`requireRole(STUDIO_ROLES)`) → `200` with saved config (`401`/`403` otherwise)
  - `POST /api/giving/receipts` (public/member) body `{ fund, amount_myr, donor_name?, email?, reference_no?, notes?, receipt_file?, receipt_filename? }` → `201` with created receipt `{ id, fund, amount_myr, donor_name, email, reference_no, notes, receipt_url, status: 'pending', submitted_at, verified_at: null, verified_by: null }`
  - `GET /api/giving/receipts` (`requireRole(STUDIO_ROLES)`) optional `?status=pending|verified` → `200` array newest-first
  - `PATCH /api/giving/receipts` (`requireRole(STUDIO_ROLES)`) body `{ id, status?: 'pending' | 'verified', notes? }` → `200` updated receipt (`404` if not found)

- [ ] **Step 1: Write the failing backend tests in `backend/tests/giving-api.test.js`**

Follow the `loadApiRoute` + `swc.transformSync` + `createMockRes` pattern from `backend/tests/api-guards.test.js`. Assert:
- `GET /api/giving/config` when `site_settings` returns `{ code: 'PGRST116' }` returns `200` with `{ intro_en, intro_zh, duitnow_qr_url: '', duitnow_label: '', accounts: [] }`.
- `PUT /api/giving/config` without auth returns `401`; as `member` returns `403`; as `admin` persists normalized config and returns `200`.
- `POST /api/giving/receipts` rejects `amount_myr: -10`, `amount_myr: 0`, `fund: 'invalid'`, `receipt_file` with `data:image/svg+xml;base64,...`, and decoded buffers > `10 * 1024 * 1024` bytes with `400`.
- `POST /api/giving/receipts` with valid `{ fund: 'general', amount_myr: 100, donor_name: 'Alice', reference_no: 'REF123' }` returns `201` with `status: 'pending'` and `receipt_url: ''`.
- `GET /api/giving/receipts` without auth returns `401`; as `member` returns `403`; as `admin` returns `200` newest-first and respects `?status=verified`.
- `PATCH /api/giving/receipts` as `admin` sets `status: 'verified'`, `verified_by`, and `verified_at`; returns `404` for an unknown `id`.

- [ ] **Step 2: Run backend tests to verify failure**

Run: `cd backend && node --test tests/giving-api.test.js`
Expected: FAIL (missing `pages/api/giving/config.js`, `receipts.js`, `lib/givingStore.js`).

- [ ] **Step 3: Add `giving: 'Giving'` to `backend/lib/googleDrive.js`**

In `STRUCTURED_AUTO_FOLDERS`, add `giving: 'Giving'`.

- [ ] **Step 4: Implement `backend/lib/givingStore.js`**

Export `CONFIG_KEY = 'ps_giving_config'`, `RECEIPTS_KEY = 'ps_giving_receipts'`, `VALID_FUNDS = ['general', 'missions', 'building']`, `VALID_RECEIPT_STATUSES = ['pending', 'verified']`, `ALLOWED_RECEIPT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']`, `MAX_RECEIPT_BYTES = 10 * 1024 * 1024`, `DEFAULT_GIVING_CONFIG`, `readGivingConfig()`, `writeGivingConfig(config)`, `readGivingReceipts()`, `writeGivingReceipts(receipts)`, `normalizeGivingConfig(input)`, and `parseAndValidateReceiptFile(dataUrl, filename)` (throws error with `statusCode = 400` on invalid format, disallowed MIME, or >10 MB).

- [ ] **Step 5: Implement `backend/pages/api/giving/config.js` and `backend/pages/api/giving/receipts.js`**

- `config.js`: `GET` returns `readGivingConfig()`; `PUT` runs `requireRole(STUDIO_ROLES)(req, res)`, validates via `normalizeGivingConfig`, writes via `writeGivingConfig`, returns `200`. Any other method returns `405`.
- `receipts.js`: Export `config = { api: { bodyParser: { sizeLimit: '15mb' } } }`. `POST` validates `fund`, finite positive `amount_myr`, optional `receipt_file` via `parseAndValidateReceiptFile` (only calling Drive if a valid file is provided and `getDriveService()` returns a client — returns `500` with clean message if file upload was requested while Drive is unconfigured), appends new receipt to `ps_giving_receipts`, returns `201`. `GET` and `PATCH` run `requireRole(STUDIO_ROLES)(req, res)` first. Zero leaked stack traces.

- [ ] **Step 6: Run backend test suite**

Run: `cd backend && npm test`
Expected: PASS (all existing tests plus `tests/giving-api.test.js`).

- [ ] **Step 7: Commit**

```bash
git add backend/lib/googleDrive.js backend/lib/givingStore.js backend/pages/api/giving/config.js backend/pages/api/giving/receipts.js backend/tests/giving-api.test.js
git commit -m "feat(giving): add DuitNow config and offering receipt API routes"
```

---

### Task 2: i18n Keys, Design Tokens & Client Mode `/giving` Page

**Files:**
- Modify: `frontend/src/i18n.js`
- Modify: `frontend/src/App.css`
- Create: `frontend/src/components/Giving.jsx`
- Test: `frontend/src/__tests__/giving-client.test.jsx`

**Interfaces:**
- Consumes: `GET /api/giving/config`, `POST /api/giving/receipts` (from Task 1).
- Produces: `<Giving BASE_URL={BASE_URL} token={token} />` default export in `frontend/src/components/Giving.jsx`, `giving.*` + `studio.giving` keys in `frontend/src/i18n.js`, `.giving-*` styles in `frontend/src/App.css`.

- [ ] **Step 1: Write the failing frontend tests in `frontend/src/__tests__/giving-client.test.jsx`**

Test with mocked `global.fetch` and `i18next` inside `MemoryRouter`:
- Renders loading state, then DuitNow QR card, fund filter chips (`All`, `General`, `Missions`, `Building`), and bank account cards from `GET /api/giving/config`.
- Filtering by `Missions` shows only missions bank account(s).
- Clicking `Copy` copies `account_number` via `navigator.clipboard.writeText` and updates button label to `Copied!`.
- When `navigator.clipboard.writeText` rejects, displays inline fallback hint (`Copy manually`) without throwing.
- Expanding the offering receipt form and submitting `amount_myr <= 0` shows inline validation error and does **not** call `POST /api/giving/receipts`.
- Submitting a valid receipt (`fund: 'general'`, `amount_myr: 50`, `donor_name: 'John'`, `reference_no: 'DN-88'`) calls `POST /api/giving/receipts` and shows an inline confirmation banner.
- Switching language to `zh` renders Chinese headings/labels (`奉献`, `复制`, `提交奉献凭证`).

- [ ] **Step 2: Run test to verify failure**

Run: `cd frontend && npx vitest run src/__tests__/giving-client.test.jsx`
Expected: FAIL (cannot resolve `../components/Giving`).

- [ ] **Step 3: Add `giving.*` and `studio.giving` translations to `frontend/src/i18n.js`**

Add matching `en` and `zh` keys for page title/subtitle, DuitNow QR card (download QR / placeholder when unconfigured), fund labels (`all`, `general`, `missions`, `building`), copy/copied/manual-copy hints, receipt submission form fields & inline validation/success/error messages, and Studio Giving labels/tabs/actions.

- [ ] **Step 4: Add `.giving-*` and `.studio-giving-*` CSS rules in `frontend/src/App.css`**

Use `--ps-orange`, `--ps-charcoal`, `--ps-gold`, `--ps-surface`, `--ps-white`, `--ps-border`, `--ps-success`, `--ps-danger`, mobile-first single column at `390×844` with zero horizontal overflow, expanding cleanly inside `StudioShell` at `1440×900`.

- [ ] **Step 5: Implement `frontend/src/components/Giving.jsx`**

Accept `{ BASE_URL = '', token = null }`. Fetch `GET ${BASE_URL}/api/giving/config` on mount. Render:
- Power Station dark hero header (`giving.title`, `giving.subtitle`, intro text for current language).
- DuitNow QR card (image with `Download QR` link when `duitnow_qr_url` is set, clean unconfigured state otherwise).
- Fund filter chips (`all`, `general`, `missions`, `building`).
- Bank account cards with `Copy` button handling both resolved and rejected `navigator.clipboard?.writeText`.
- Collapsible **Submit Offering Slip** card with `fund`, `amount_myr`, `donor_name`, `email`, `reference_no`, `notes`, optional file input (`accept="image/jpeg,image/png,image/webp,application/pdf"`, client-side size check ≤ 10 MB converted via `FileReader.readAsDataURL`), inline validation, and `role="status"` confirmation banner. Zero `alert()` calls.

- [ ] **Step 6: Run test to verify pass**

Run: `cd frontend && npx vitest run src/__tests__/giving-client.test.jsx`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/i18n.js frontend/src/App.css frontend/src/components/Giving.jsx frontend/src/__tests__/giving-client.test.jsx
git commit -m "feat(giving): add Client Mode /giving page with DuitNow QR and receipt form"
```

---

### Task 3: CSV Export Helper & Admin Studio `/studio/giving` Manager

**Files:**
- Create: `frontend/src/utils/givingCsv.js`
- Create: `frontend/src/components/StudioGiving.jsx`
- Test: `frontend/src/__tests__/giving-studio.test.jsx`

**Interfaces:**
- Consumes: `GET /api/giving/config`, `PUT /api/giving/config`, `GET /api/giving/receipts`, `PATCH /api/giving/receipts`, `POST /api/upload` (existing Drive proxy for QR image upload).
- Produces:
  - `buildGivingReceiptsCsv(receipts)` in `frontend/src/utils/givingCsv.js` → returns UTF-8 CSV string prefixed with `\uFEFF` and formula-safe cell escaping.
  - `<StudioGiving token={token} BASE_URL={BASE_URL} />` default export in `frontend/src/components/StudioGiving.jsx`.

- [ ] **Step 1: Write the failing tests in `frontend/src/__tests__/giving-studio.test.jsx`**

Assert:
- `buildGivingReceiptsCsv([{ id: '1', submitted_at: '2026-12-19T08:00:00Z', fund: 'general', amount_myr: 120, donor_name: '=SUM(A1)', email: 'a@b.com', reference_no: 'REF1', status: 'pending', receipt_url: '', notes: '林弟兄, 谢谢' }])`:
  - Starts with `\uFEFF`.
  - Prefixes formula-starting `donor_name` (`=SUM(A1)`) with `'` inside quotes (`"'=SUM(A1)"`).
  - Preserves CJK text and quotes cells containing commas (`"林弟兄, 谢谢"`).
- `StudioGiving` loads config and receipts; allows adding/editing a bank account and saving via `PUT /api/giving/config` with `Authorization: Bearer <token>`.
- `StudioGiving` switches to the **Submitted Receipts** tab, filters by `Pending` / `Verified`, and clicking `Mark Verified` calls `PATCH /api/giving/receipts` with `{ id, status: 'verified' }` and updates the row badge inline.
- Displays inline success/error banners (zero `alert()` calls).

- [ ] **Step 2: Run test to verify failure**

Run: `cd frontend && npx vitest run src/__tests__/giving-studio.test.jsx`
Expected: FAIL (missing `givingCsv.js` and `StudioGiving.jsx`).

- [ ] **Step 3: Implement `frontend/src/utils/givingCsv.js`**

Export `escapeCsvCell(value)` (neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r` by prefixing `'`, doubles internal `"`, wraps in `"..."` when containing `,`, `"`, `\n`, `\r`, or leading formula prefix) and `buildGivingReceiptsCsv(receipts)` returning `\uFEFF` + header row + rows for `submitted_at,fund,amount_myr,donor_name,email,reference_no,status,receipt_url,notes`.

- [ ] **Step 4: Implement `frontend/src/components/StudioGiving.jsx`**

Accept `{ token, BASE_URL = '' }`. Provide two tabs:
1. **QR & Bank Settings**: Bilingual `intro_en` / `intro_zh`, `duitnow_label`, DuitNow QR image preview + upload button (uploads base64 via `POST ${BASE_URL}/api/upload` with `{ folder: 'giving', filename, file }` and stores returned `url` into `duitnow_qr_url`), editable list of fund bank accounts (`Add Account`, `Remove`), and `Save Settings` (`PUT /api/giving/config`).
2. **Submitted Receipts**: Status filter pills (`All`, `Pending`, `Verified`), `Export CSV` button using `buildGivingReceiptsCsv` (triggers blob download `giving-receipts-YYYY-MM-DD.csv`), receipt rows showing fund pill, MYR amount, donor name/ref, link to `receipt_url`, inline treasurer note input, and `Mark Verified` / `Reopen` toggle (`PATCH /api/giving/receipts`).

- [ ] **Step 5: Run test to verify pass**

Run: `cd frontend && npx vitest run src/__tests__/giving-studio.test.jsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/utils/givingCsv.js frontend/src/components/StudioGiving.jsx frontend/src/__tests__/giving-studio.test.jsx
git commit -m "feat(giving): add StudioGiving manager and formula-safe CSV export"
```

---

### Task 4: Wire Routes, Navigation Links & Run Full Verification

**Files:**
- Modify: `frontend/src/App.jsx`
- Modify: `frontend/src/components/Sidebar.jsx`
- Modify: `frontend/src/components/Home.jsx`
- Modify: `frontend/src/components/Salvation.jsx`

**Interfaces:**
- Consumes: `<Giving />` (Task 2), `<StudioGiving />` (Task 3).
- Produces: Active `/giving` route in `ClientShell`, role-gated `/studio/giving` route in `StudioShell`, sidebar link in `Sidebar.jsx`, and quick links in `Home.jsx` and `Salvation.jsx`.

- [ ] **Step 1: Wire `/giving` and `/studio/giving` in `frontend/src/App.jsx`**

- Import `Giving` and `StudioGiving`.
- Inside `<Route path="/studio" ...>`, add `<Route path="giving" element={<StudioGiving token={token} BASE_URL={BASE_URL} />} />`.
- Inside `<Route element={<ClientShell ...>}>`, add `<Route path="/giving" element={<Giving BASE_URL={BASE_URL} token={token} />} />`.

- [ ] **Step 2: Add Studio nav entry in `frontend/src/components/Sidebar.jsx`**

Import `Heart` (or `HandHeart`) from `lucide-react` and add `{ to: '/studio/giving', labelKey: 'studio.giving', icon: HandHeart }` to `STUDIO_NAV_ITEMS`.

- [ ] **Step 3: Add Client Mode links to `/giving` in `Home.jsx` and `Salvation.jsx`**

Add a concise, token-styled link card/button pointing to `/giving` (`t('giving.cta_link')`) in `Home.jsx` quick actions and in `Salvation.jsx` (`/connect`) without disturbing the 5-tab `BottomTabBar`.

- [ ] **Step 4: Run full backend & frontend tests and production build**

Run:
- `cd backend && npm test`
- `cd frontend && npm test && npx vite build`
Expected: Both test suites pass and Vite production build succeeds with zero errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/App.jsx frontend/src/components/Sidebar.jsx frontend/src/components/Home.jsx frontend/src/components/Salvation.jsx
git commit -m "feat(giving): wire /giving and /studio/giving routes and navigation links"
```

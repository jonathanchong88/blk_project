# Phase 3 Production Deploy & QA Checklist

## 1. Required Environment Variables

### Backend (`backend/` on Render)
- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_KEY` — Supabase service/anon key
- `SECRET_KEY` — JWT / signing secret
- `VAPID_PUBLIC_KEY` & `VAPID_PRIVATE_KEY` — Web Push VAPID keypair (`studio/crm` & `Home`/`Profile` push)
- `RESEND_API_KEY` & `RESEND_FROM_EMAIL` — Resend API key & sender address (`POST /api/salvation/follow-up-email`)
- `GOOGLE_DRIVE_*` — Service account credentials for `/gallery` & `/studio/cms` Drive albums

### Frontend (`frontend/` on Render Static Site)
- `VITE_API_URL` — Backend base URL (auto-wired via `render.yaml`)
- `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` — Supabase client auth
- `VITE_VAPID_PUBLIC_KEY` — Must match backend `VAPID_PUBLIC_KEY`

## 2. Automated Verification Commands
```bash
cd backend && npm test && npm run build
cd frontend && npm test && npx vite build
```

## 3. Post-Deploy Smoke Checks
1. **Health Check:** `GET /api/ping` returns `200 OK`.
2. **Client PWA (`390×844`):**
   - `/`, `/events`, `/teaching`, `/gallery`, `/connect`, `/profile`, `/worship/songs/:id` render with zero horizontal overflow in EN & 简体中文.
   - Logged-out or `member` users visiting `/studio/*`, `/events/create`, `/news/create`, `/worship/songs/create`, `/admin/welcome-section`, or `/users/:id/edit` redirect cleanly to `/`.
3. **Admin Studio (`1440×900`):**
   - `/studio/overview` shows KPI cards, Attendance & Ministry Trends (`30d`/`90d`/`all`), and Pending Member Approvals.
   - `/studio/scanner` supports live QR scan, roster filtering, manual check-in toggle, and UTF-8 CSV export.
   - `/studio/crm` supports Quick Push Templates, Recent Broadcast History, and CRM Follow-Up Email triggers.

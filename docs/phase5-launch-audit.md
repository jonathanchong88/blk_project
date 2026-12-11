# Phase 5 Production Launch & QA Audit Checklist (PS-505)

## 1. Render Blueprint (`render.yaml`) Environment Audit
Verify all required environment variables are configured in both `todo-app-common-prod` and `todo-app-common-dev` (with zero hardcoded secrets in `render.yaml`):
- **Core Auth & Database:** `SUPABASE_URL`, `SUPABASE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SECRET_KEY`
- **Web Push & Reminders:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VITE_VAPID_PUBLIC_KEY`, `CRON_SECRET`
- **Frontend & CORS Origins:** `FRONTEND_URL`, `VITE_FRONTEND_URL`
- **Email Follow-Up:** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- **Google Drive Media:** `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_DRIVE_FOLDER_ID`, `GOOGLE_DRIVE_HOME_FOLDER_ID`, `GOOGLE_DRIVE_MEETING_FOLDER_ID`, `GOOGLE_DRIVE_NEWS_FOLDER_ID`, `GOOGLE_DRIVE_PROFILE_FOLDER_ID`, `GOOGLE_DRIVE_SONG_FOLDER_ID`

## 2. Automated Verification Commands
```bash
cd backend && npm test && npm run build
cd frontend && npm test && npx vite build
```

## 3. Offline PWA & Push Deep-Link Verification
1. Visit `/events` and `/worship/songs/:id` while online so `power-station-v2` and `power-station-api-v2` populate the runtime cache.
2. Switch Chrome DevTools Network tab to **Offline**:
   - Confirm the offline indicator banner renders inside `ClientShell` in EN and 简体中文.
   - Confirm `/events` still displays cached RSVPs + QR Check-In Pass and `/worship/songs/:id` displays cached lyrics/chords without crashing.
3. Verify `notificationclick` in `frontend/public/sw.js` deep-links cleanly to `/news/:id`, `/events/:id`, and `/worship/schedule`.

## 4. Production Smoke & Trello Promotion Sign-Off
1. `GET /api/ping` returns `200 OK` (`{ status: 'ok', timestamp, uptime }`).
2. CORS allowlist in `backend/middleware.js` includes `FRONTEND_URL` / `VITE_FRONTEND_URL` and `https://blk-project-frontend-dev.onrender.com`.
3. `POST /api/notifications/reminders` rejects unauthorized calls (`401`/`403`) and succeeds with `x-cron-secret`.
4. After verifying `Ready for QA` tickets on staging (`develop`), promote verified Trello cards to `Ready for production` and deploy `main`.

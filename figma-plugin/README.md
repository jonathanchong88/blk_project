# Power Station (活力站) — Figma UI Generator & Web Exports

Two-mode Web & PWA Figma UI for **Power Station (活力站)** (`jonathanchong88/blk_project`, pure Web & PWA — no native iOS/Android).

## Screens Included (11 Frames)

- **00 — Design System & Two-Mode Architecture** (`1440px`)
- **Mode 1 — Client Mode PWA (`/*`, `390×844`, 5 Bottom Tabs)**
  1. **Home** — Next Service card, Worship Serving RSVP (Confirm/Decline), Latest News
  2. **Events** — Filter pills, 1-tap RSVP cards + scannable PWA QR Check-In Pass
  3. **Teaching** — YouTube sermon embed, Google Drive study PDF, sermon notes, worship setlist & chords
  4. **Gallery** — Google Drive photo albums grid with category filters
  5. **Connect** — Dark gold Next-Step / Salvation card + Prayer, Cell Group, Worship Band & Pastor links
- **Mode 2 — Church Admin Studio (`/studio/*`, `1440×900`, Role-Gated)**
  1. **Overview & Member Approvals** — KPIs & pending account approval queue
  2. **Worship & Rehearsal Planner** — Band roster RSVPs, rehearsal notes & setlist chords builder
  3. **Browser QR Check-In Scanner** — Live camera viewfinder, verified toast, manual fallback & attendance meter
  4. **Teaching, News & Album CMS** — YouTube URL, Drive PDF, linked setlist & album publisher
  5. **Next-Step CRM & Web Push Composer** — Salvation/Connect follow-up pipeline & PWA push composer with live preview

## How to Open in Figma

- **Figma Desktop (native Auto Layout + Styles):**
  Import `figma-plugin/manifest.json` via **Plugins → Development → Import plugin from manifest…**, then run **Power Station (BLK Project) — UI Generator**.
- **Figma Web (`figma.com`, no Desktop app needed):**
  Drag and drop the 11 `.svg` files from `figma-export/svg/` straight onto any Figma canvas.

# Power Station (BLK Project) — Figma UI Generator Plugin

A zero-build Figma plugin that generates the complete **Power Station (LCMS Balakong)** web app UI directly inside Figma using native **Auto Layout**, **Paint Styles**, and **Text Styles**.

## What It Generates

1. **Design System & Tokens** — Brand palette (`#FE5708` Power Orange, `#1A1A1A` Charcoal, `#B87D00` / `#F5C842` Salvation Gold, `#007BFF` Schedule Blue), typography scale (`Inter`), buttons, badges, inputs, and cards.
2. **Home Dashboard** — Persistent dark sidebar, language/account top bar, hero banner, My Schedule & Salvation Decisions widgets, Upcoming Events carousel, Latest News row, New Songs row, Welcome Testimonials grid, and Footer.
3. **Events** — Header with Past Events & Create Event actions, search/sort toolbar, and month-grouped event cards grid with like counters.
4. **News & Announcements** — Search bar, Date/Name sort toggles, and upcoming news cards with date ranges.
5. **Worship Suite (3 Screens)** —
   - **Worship Songs** library with search, sort dropdown, and `NEW` badges
   - **Worship Band** roles grid (Worship Leader, Vocalist, Acoustic/Electric Guitar, Bass, Drums, Keyboard, PA System, Projection)
   - **Worship Schedule & Service Planner** with team assignments, rehearsal details, and setlist builder
6. **Salvation Experience** — Dark cinematic `#0A0A0A` & gold theme with Hero, 4-step Teaching cards, FAQ accordion, and Salvation Commitment form.
7. **Auth (Login & Sign Up)** — Split-screen dark presentation card paired with Login and Sign Up forms.

## How to Run in Figma (No Build Required)

1. Open **Figma Desktop** and open any design file (or create a new blank file).
2. In the top menu, go to **Plugins → Development → Import plugin from manifest…**
3. Select [`manifest.json`](./manifest.json) inside this `figma-plugin/` folder.
4. Run **Plugins → Development → Power Station (BLK Project) — UI Generator**.
5. Pick the screens and options you want, then click **Generate UI in Figma**.

> **Tip:** All generated frames use Figma Auto Layout and editable text/color layers, so you can immediately tweak spacing, swap placeholder imagery with real photos, or turn sections into Figma Components.

// Generates drag-and-drop editable SVG files for figma.com
// AND a self-contained HTML file for previewing or importing via html.to.design.

const fs = require('fs');
const path = require('path');

const OUT_DIR = __dirname;
const SVG_DIR = path.join(OUT_DIR, 'svg');
fs.mkdirSync(SVG_DIR, { recursive: true });

const C = {
  orange: '#FE5708',
  gold: '#B87D00',
  goldLight: '#F5C842',
  amber: '#F0A500',
  blue: '#007BFF',
  blueSoft: '#E3F2FD',
  blueDark: '#1565C0',
  black: '#0A0A0A',
  charcoal: '#1A1A1A',
  slate900: '#18181B',
  slate700: '#3F3F46',
  slate600: '#52525B',
  slate500: '#71717A',
  slate400: '#A1A1AA',
  slate300: '#D4D4D8',
  slate200: '#E4E4E7',
  slate100: '#F4F4F5',
  bgLight: '#F8F9FA',
  white: '#FFFFFF',
  danger: '#FF4757',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warningSoft: '#FEF3C7',
};

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

let gradId = 0;
function makeSvg(width, height, bg, drawFn) {
  const defs = [];
  const body = [];

  const grad = (c1, c2, vertical = false) => {
    const id = 'g' + ++gradId;
    defs.push(
      `<linearGradient id="${id}" x1="0%" y1="0%" x2="${vertical ? '0%' : '100%'}" y2="${vertical ? '100%' : '0%'}">` +
        `<stop offset="0%" stop-color="${c1}"/>` +
        `<stop offset="100%" stop-color="${c2}"/>` +
      `</linearGradient>`
    );
    return `url(#${id})`;
  };

  const r = (x, y, w, h, fill, rx = 0, stroke = '', sw = 1, op = 1) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"` +
    (stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : '') +
    (op < 1 ? ` opacity="${op}"` : '') +
    `/>`;

  const t = (x, y, text, size = 14, weight = 400, fill = C.slate900, anchor = 'start', ls = 0) =>
    `<text x="${x}" y="${y}" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"` +
    (ls ? ` letter-spacing="${ls}"` : '') +
    `>${esc(text)}</text>`;

  const circ = (cx, cy, rad, fill) => `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}"/>`;

  const badge = (x, y, label, bgFill, textFill) => {
    const w = Math.max(54, label.length * 7.2 + 20);
    return (
      `<g id="Badge_${esc(label).replace(/\W+/g, '_')}">` +
      r(x, y, w, 24, bgFill, 12) +
      t(x + w / 2, y + 16, label, 11, 700, textFill, 'middle') +
      `</g>`
    );
  };

  const btn = (x, y, w, h, label, bgFill, textFill, stroke = '', rx = 8) =>
    `<g id="Button_${esc(label).replace(/\W+/g, '_')}">` +
    r(x, y, w, h, bgFill, rx, stroke) +
    t(x + w / 2, y + h / 2 + 5, label, 13, 700, textFill, 'middle') +
    `</g>`;

  const input = (x, y, w, h, placeholder, dark = false, trailing = '') =>
    `<g id="Input">` +
    r(x, y, w, h, dark ? '#18181B' : C.white, 8, dark ? '#3F3F46' : C.slate300) +
    t(x + 14, y + h / 2 + 5, placeholder, 13, 400, dark ? C.slate400 : C.slate500) +
    (trailing ? t(x + w - 14, y + h / 2 + 5, trailing, 12, 500, C.slate400, 'end') : '') +
    `</g>`;

  const cover = (x, y, w, h, c1, c2, tag, caption) =>
    `<g id="Cover">` +
    r(x, y, w, h, grad(c1, c2), 0) +
    (tag ? badge(x + 14, y + 14, tag, C.black, C.white) : '') +
    (caption ? t(x + 14, y + h - 14, caption, 11, 600, C.white, 'start') : '') +
    `</g>`;

  const ctx = { body, grad, r, t, circ, badge, btn, input, cover, push: (s) => body.push(s) };
  drawFn(ctx);

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n` +
    `<defs>\n${defs.join('\n')}\n</defs>\n` +
    `<rect width="${width}" height="${height}" fill="${bg}"/>\n` +
    body.join('\n') +
    `\n</svg>\n`
  );
}

// Reusable App Shell (1440 x height)
function appShell(height, activeNav, drawMain) {
  return makeSvg(1440, height, C.bgLight, (ctx) => {
    const { r, t, circ, push } = ctx;

    // Sidebar (250px)
    push(`<g id="Sidebar">`);
    push(r(0, 0, 250, height, C.charcoal));
    push(t(20, 44, 'POWER STATION', 20, 900, C.white, 'start', 0.8));
    push(t(20, 64, '(LCMS Balakong)', 12, 500, C.slate400));
    push(r(16, 84, 218, 1, C.white, 0, '', 0, 0.1));

    const mainLinks = ['Home', 'Events', 'Salvation', 'Activities', 'News', 'Users', 'Commitments'];
    let y = 104;
    for (const label of mainLinks) {
      const act = label === activeNav;
      if (act) push(r(16, y, 218, 38, C.orange, 8));
      push(t(30, y + 24, label, 14, act ? 700 : 500, act ? C.white : C.slate400));
      y += 44;
    }

    y += 16;
    push(t(30, y, 'WORSHIP', 11, 700, C.slate500, 'start', 1.2));
    y += 14;
    for (const label of ['Songs', 'Worship Band', 'Schedule']) {
      const act = label === activeNav;
      if (act) push(r(16, y, 218, 38, C.orange, 8));
      push(t(30, y + 24, label, 14, act ? 700 : 500, act ? C.white : C.slate400));
      y += 44;
    }
    push(`</g>`);

    // TopBar
    push(`<g id="TopBar">`);
    push(r(250, 0, 1190, 64, C.white, 0, C.slate200));
    push(t(284, 37, 'Power Station • Community Portal', 13, 600, C.slate500));
    push(r(1140, 17, 94, 30, C.white, 6, C.slate300));
    push(t(1187, 36, 'English ▾', 12, 500, C.slate700, 'middle'));
    push(r(1246, 16, 92, 32, C.slate100, 6));
    push(circ(1264, 32, 9, C.orange));
    push(t(1280, 37, 'Profile', 13, 600, C.slate900));
    push(t(1358, 37, 'Logout', 13, 600, C.danger));
    push(`</g>`);

    // Main Content area (x=290, width=1110, y starts at 96)
    push(`<g id="MainContent">`);
    drawMain(ctx, 290, 96, 1110);
    push(`</g>`);

    // Footer
    push(`<g id="Footer">`);
    push(r(250, height - 68, 1190, 68, C.charcoal));
    push(t(290, height - 29, 'Power Station (LCMS Balakong) — Community, Worship & Events', 13, 500, C.slate400));
    push(t(1400, height - 29, '© 2026 BLK Project • Built with Love', 12, 400, C.slate500, 'end'));
    push(`</g>`);
  });
}

// ---------------------------------------------------------------------------
// 00 — Design System
// ---------------------------------------------------------------------------
const s00 = makeSvg(1440, 1080, C.white, ({ r, t, badge, btn, input, push }) => {
  push(`<g id="Header">`);
  push(badge(56, 48, 'DESIGN SYSTEM v1.0', C.orange, C.white));
  push(t(56, 112, 'Power Station (BLK Project) UI Kit', 36, 900, C.slate900));
  push(t(56, 140, 'Foundational color tokens, typography scale, and reusable interface components for LCMS Balakong.', 15, 400, C.slate500));
  push(`</g>`);

  push(`<g id="ColorPalette">`);
  push(t(56, 196, '01. Color Palette', 20, 700, C.slate900));
  const swatches = [
    ['Power Orange', C.orange],
    ['Salvation Gold', C.gold],
    ['Gold Highlight', C.goldLight],
    ['Schedule Blue', C.blue],
    ['Charcoal', C.charcoal],
    ['Salvation Black', C.black],
    ['Surface Light', C.bgLight],
    ['Border Gray', C.slate200],
    ['Danger Red', C.danger],
    ['Success Green', C.success],
  ];
  swatches.forEach(([name, hex], i) => {
    const x = 56 + i * 134;
    const y = 216;
    push(r(x, y, 120, 118, C.white, 10, C.slate200));
    push(r(x, y, 120, 68, hex, 10));
    push(r(x, y + 58, 120, 10, hex));
    push(t(x + 10, y + 90, name, 11, 700, C.slate900));
    push(t(x + 10, y + 106, hex, 11, 400, C.slate500));
  });
  push(`</g>`);

  push(`<g id="Typography">`);
  push(t(56, 386, '02. Typography (Inter)', 20, 700, C.slate900));
  push(r(56, 406, 1328, 310, C.white, 12, C.slate200));
  const samples = [
    ['Display Hero — 44px Black', 44, 900, 'Welcome to Power Station', 462],
    ['Heading 1 — 30px Bold', 30, 700, 'Upcoming Community Events', 514],
    ['Heading 2 — 22px Bold', 22, 700, 'Worship Schedule & Service Planner', 558],
    ['Heading 3 — 16px SemiBold', 16, 600, 'Sunday Celebration Service — LCMS Balakong', 598],
    ['Body Regular — 14px Regular', 14, 400, 'Stay connected with our community. Discover upcoming events, worship setlists, and local activities.', 636],
    ['Caption — 11px Bold', 11, 700, 'WORSHIP MINISTRY • UPDATED DEC 2026', 674],
  ];
  for (const [meta, sz, wt, text, y] of samples) {
    push(t(84, y, meta, 12, 500, C.slate500));
    push(t(310, y, text, sz, wt, C.slate900));
  }
  push(`</g>`);

  push(`<g id="Components">`);
  push(t(56, 766, '03. Core Components', 20, 700, C.slate900));
  push(r(56, 786, 650, 236, C.white, 12, C.slate200));
  push(t(80, 818, 'Buttons', 14, 700, C.slate900));
  push(btn(80, 834, 136, 40, 'Primary Action', C.charcoal, C.white));
  push(btn(228, 834, 124, 40, 'Orange CTA', C.orange, C.white));
  push(btn(364, 834, 120, 40, 'Plan Service', C.blue, C.white));
  push(btn(496, 834, 120, 40, 'Secondary', C.white, C.slate900, C.slate200));

  push(t(80, 912, 'Status & Role Badges', 14, 700, C.slate900));
  push(badge(80, 928, 'NEW', C.danger, C.white));
  push(badge(146, 928, 'Worship Leader', C.blueSoft, C.blueDark));
  push(badge(284, 928, 'Acoustic Guitar', C.warningSoft, C.gold));
  push(badge(420, 928, 'Approved', C.successSoft, C.success));
  push(badge(514, 928, 'Admin', C.charcoal, C.white));

  push(r(734, 786, 650, 236, C.white, 12, C.slate200));
  push(t(758, 818, 'Inputs & Selectors', 14, 700, C.slate900));
  push(input(758, 836, 602, 42, 'Search events / 搜索活动', false, '⌕'));
  push(input(758, 892, 602, 42, 'Email address (e.g. member@powerstation.my)', false));
  push(input(758, 948, 602, 42, 'Sort by: Latest', false, '▾'));
  push(`</g>`);
});

// ---------------------------------------------------------------------------
// 01 — Home Dashboard
// ---------------------------------------------------------------------------
const s01 = appShell(2160, 'Home', ({ r, t, circ, badge, btn, cover, grad, push }, x0, y0, w) => {
  // Hero
  push(`<g id="HeroBanner">`);
  push(r(x0, y0, w, 240, grad('#141418', '#2A1810'), 16));
  push(badge(x0 + 44, y0 + 36, 'POWER STATION • LCMS BALAKONG', C.orange, C.white));
  push(t(x0 + 44, y0 + 106, 'Welcome Home to Our Community', 36, 900, C.white));
  push(t(x0 + 44, y0 + 136, 'Stay connected with upcoming church events, weekly worship setlists, community news, and life-changing gatherings.', 15, 400, C.slate300));
  push(btn(x0 + 44, y0 + 164, 156, 42, 'Explore Events', C.orange, C.white));
  push(btn(x0 + 214, y0 + 164, 210, 42, 'KNOW ABOUT SALVATION', grad(C.gold, C.goldLight), C.black, '', 21));
  push(`</g>`);

  // Dashboard Widgets
  const wy = y0 + 272;
  push(`<g id="DashboardWidgets">`);
  // Widget 1: My Schedule
  push(r(x0, wy, 545, 224, C.white, 12, C.slate200));
  push(r(x0 + 20, wy + 22, 4, 22, C.blue, 2));
  push(t(x0 + 34, wy + 39, 'My Upcoming Schedule', 17, 700, C.slate900));
  push(t(x0 + 520, wy + 38, 'View all →', 12, 600, C.blue, 'end'));
  const sched = [
    ['Sunday Celebration Service', 'Dec 6, 2026 • 10:00 AM', 'Worship Leader'],
    ['Youth Prayer & Worship Night', 'Dec 11, 2026 • 8:00 PM', 'Acoustic Guitar'],
    ['Christmas Eve Candlelight', 'Dec 24, 2026 • 7:30 PM', 'Vocalist'],
  ];
  sched.forEach(([ev, dt, role], i) => {
    const ry = wy + 68 + i * 48;
    push(t(x0 + 24, ry + 14, ev, 14, 600, C.slate900));
    push(t(x0 + 24, ry + 32, dt, 12, 400, C.slate500));
    push(badge(x0 + 392, ry + 8, role, C.blueSoft, C.blueDark));
  });

  // Widget 2: Salvation Decisions
  const wx2 = x0 + 565;
  push(r(wx2, wy, 545, 224, C.white, 12, C.slate200));
  push(r(wx2 + 20, wy + 22, 4, 22, C.orange, 2));
  push(t(wx2 + 34, wy + 39, 'Salvation Decisions', 17, 700, C.orange));
  push(t(wx2 + 24, wy + 118, '24', 56, 900, C.slate900));
  push(t(wx2 + 24, wy + 150, 'Total commitments recorded this quarter • Click to review & follow up', 13, 400, C.slate500));
  push(badge(wx2 + 24, wy + 174, '+5 this month', C.successSoft, C.success));
  push(badge(wx2 + 148, wy + 174, 'Admin View', C.slate100, C.slate700));
  push(`</g>`);

  // Helper for 3-column section
  const drawRow = (secId, title, y, cards) => {
    push(`<g id="${secId}">`);
    push(t(x0, y + 24, title, 22, 700, C.slate900));
    push(btn(x0 + w - 104, y, 104, 36, 'View All', C.white, C.slate900, C.slate200));
    cards.forEach((c, i) => {
      const cx = x0 + i * 377;
      const cy = y + 52;
      push(r(cx, cy, 356, 250, C.white, 12, C.slate200));
      push(cover(cx, cy, 356, 138, c.c1, c.c2, c.tag, c.cap));
      push(t(cx + 16, cy + 168, c.title, 15, 700, C.slate900));
      if (c.isNew) push(badge(cx + 286, cy + 150, 'NEW', C.danger, C.white));
      push(t(cx + 16, cy + 192, c.meta, 12, 400, C.slate500));
      if (c.footL) push(t(cx + 16, cy + 228, c.footL, 12, 600, C.danger));
      if (c.footR) push(t(cx + 340, cy + 228, c.footR, 12, 600, C.orange, 'end'));
    });
    push(`</g>`);
  };

  drawRow('UpcomingEvents', 'Upcoming Events', wy + 260, [
    { title: 'Sunday Celebration Service', meta: 'Dec 6, 2026 • Main Sanctuary', tag: 'UPCOMING', cap: 'Event Cover Photo', footL: '♥ 18 Likes', footR: 'Details →', c1: '#1E3A5F', c2: '#0F172A' },
    { title: 'Christmas Caroling Outreach', meta: 'Dec 13, 2026 • Balakong Town', tag: 'UPCOMING', cap: 'Event Cover Photo', footL: '♥ 32 Likes', footR: 'Details →', c1: '#7C2D12', c2: '#431407' },
    { title: 'New Year Watchnight Service', meta: 'Dec 31, 2026 • Main Hall', tag: 'UPCOMING', cap: 'Event Cover Photo', footL: '♥ 45 Likes', footR: 'Details →', c1: '#312E81', c2: '#1E1B4B' },
  ]);

  drawRow('LatestNews', 'Latest News', wy + 596, [
    { title: 'December Food Bank Drive', meta: 'Dec 1 — Dec 20, 2026', tag: 'NEWS', cap: 'Announcement Visual', c1: '#065F46', c2: '#064E3B' },
    { title: 'Baptism Class Registration Open', meta: 'Dec 5 — Dec 18, 2026', tag: 'NEWS', cap: 'Announcement Visual', c1: '#1E40AF', c2: '#1E3A8A' },
    { title: 'Youth Camp 2027 Early Bird', meta: 'Dec 10 — Jan 15, 2027', tag: 'NEWS', cap: 'Announcement Visual', c1: '#9A3412', c2: '#7C2D12' },
  ]);

  drawRow('NewSongs', 'New Worship Songs', wy + 932, [
    { title: 'Goodness of God', meta: 'Bethel Music • English', tag: 'WORSHIP', cap: 'Song Artwork', isNew: true, c1: '#4C1D95', c2: '#2E1065' },
    { title: '恩典之路 (Path of Grace)', meta: 'Stream of Praise • Chinese', tag: 'WORSHIP', cap: 'Song Artwork', isNew: true, c1: '#831843', c2: '#500724' },
    { title: 'Build My Life', meta: 'Housefires • English', tag: 'WORSHIP', cap: 'Song Artwork', isNew: false, c1: '#0F766E', c2: '#134E4A' },
  ]);

  // Welcome Testimonials
  const ty = wy + 1280;
  push(`<g id="WelcomeTestimonials">`);
  push(r(x0, ty, w, 390, C.white, 16, C.slate200));
  push(t(x0 + w / 2, ty + 52, 'Words of Welcome', 26, 900, C.slate900, 'middle'));
  push(r(x0 + w / 2 - 28, ty + 66, 56, 3, C.amber, 2));
  push(t(x0 + w / 2, ty + 92, 'Hear from our pastors and community leaders at LCMS Balakong.', 14, 400, C.slate500, 'middle'));

  const people = [
    ['Ps. Daniel Tan', 'Senior Pastor', '"No matter where you are in life, there is a place', 'for you here. Welcome home to Power Station."', false],
    ['Rachel Lim', 'Worship Director', '"Worship is more than music—it is our community', 'lifting one voice in gratitude and hope every week."', true],
    ['Jonathan Chong', 'Youth & Community', '"We believe in growing together through authentic', 'fellowship, service, and joyful gatherings."', false],
  ];
  people.forEach(([name, role, q1, q2, center], i) => {
    const cx = x0 + 36 + i * 352;
    const cy = ty + 124;
    push(r(cx, cy, 334, 230, C.white, 12, center ? C.amber : C.slate200, center ? 2 : 1));
    push(circ(cx + 167, cy + 48, 28, center ? C.orange : C.charcoal));
    push(t(cx + 167, cy + 106, q1, 13, 400, C.slate700, 'middle'));
    push(t(cx + 167, cy + 126, q2, 13, 400, C.slate700, 'middle'));
    push(t(cx + 167, cy + 174, name, 14, 700, C.slate900, 'middle'));
    push(t(cx + 167, cy + 194, role, 12, 600, C.amber, 'middle'));
  });
  push(`</g>`);
});

// ---------------------------------------------------------------------------
// 02 — Events
// ---------------------------------------------------------------------------
const s02 = appShell(1120, 'Events', ({ r, t, badge, btn, input, cover, push }, x0, y0, w) => {
  push(t(x0, y0 + 28, 'Upcoming Events', 28, 900, C.slate900));
  push(t(x0, y0 + 52, 'Discover gatherings, outreach, and special services at Power Station.', 14, 400, C.slate500));
  push(btn(x0 + w - 280, y0 + 8, 124, 40, 'Past Events', C.white, C.slate900, C.slate200));
  push(btn(x0 + w - 144, y0 + 8, 144, 40, '+ Create Event', C.orange, C.white));

  push(input(x0, y0 + 76, w - 132, 42, 'Search events / 搜索活动', false, '⌕'));
  push(btn(x0 + w - 120, y0 + 76, 120, 42, 'Sorting ↑', C.white, C.slate900, C.slate300));

  const drawMonth = (label, my, items) => {
    push(`<g id="Month_${label.replace(/\s+/g, '_')}">`);
    push(t(x0, my, label.toUpperCase(), 13, 700, C.slate500, 'start', 1.2));
    push(r(x0, my + 10, w, 1, C.slate200));
    items.forEach(([title, dt, loc, likes, c1, c2], i) => {
      const cx = x0 + i * 377;
      const cy = my + 26;
      push(r(cx, cy, 356, 300, C.white, 12, C.slate200));
      push(cover(cx, cy, 356, 155, c1, c2, dt, loc));
      push(t(cx + 16, cy + 186, title, 16, 700, C.slate900));
      push(t(cx + 16, cy + 208, dt + ' • ' + loc, 12, 400, C.slate500));
      push(t(cx + 16, cy + 234, 'Join us for a meaningful time of worship and fellowship.', 12, 400, C.slate600));
      push(t(cx + 16, cy + 276, '♥ ' + likes, 13, 600, C.danger));
      push(badge(cx + 244, cy + 258, 'View Details', C.slate100, C.slate900));
    });
    push(`</g>`);
  };

  drawMonth('December 2026', y0 + 160, [
    ['Sunday Celebration Service', 'Dec 6, 2026', 'Main Sanctuary', 18, '#1E3A5F', '#0F172A'],
    ['Youth Prayer & Worship Night', 'Dec 11, 2026', 'Youth Hall', 27, '#581C87', '#3B0764'],
    ['Christmas Eve Candlelight', 'Dec 24, 2026', 'Main Sanctuary', 64, '#7C2D12', '#431407'],
  ]);
  drawMonth('January 2027', y0 + 530, [
    ['New Year Thanksgiving Service', 'Jan 3, 2027', 'Main Sanctuary', 41, '#065F46', '#064E3B'],
    ['Community Family Picnic', 'Jan 16, 2027', 'Balakong Park', 22, '#0369A1', '#0C4A6E'],
    ['Leadership Vision Retreat', 'Jan 23, 2027', 'Conference Room', 15, '#3730A3', '#1E1B4B'],
  ]);
});

// ---------------------------------------------------------------------------
// 03 — News
// ---------------------------------------------------------------------------
const s03 = appShell(1040, 'News', ({ r, t, badge, btn, input, cover, push }, x0, y0, w) => {
  push(t(x0, y0 + 28, 'News & Announcements', 28, 900, C.slate900));
  push(t(x0, y0 + 52, 'Stay informed with church notices, community drives, and ministry updates.', 14, 400, C.slate500));
  push(btn(x0 + w - 270, y0 + 8, 118, 40, 'Past News', C.white, C.slate900, C.slate200));
  push(btn(x0 + w - 140, y0 + 8, 140, 40, '+ Create News', C.orange, C.white));

  push(input(x0, y0 + 76, w - 220, 42, 'Search news & announcements...', false, '⌕'));
  push(btn(x0 + w - 208, y0 + 76, 98, 42, 'Date ↓', C.blue, C.white));
  push(btn(x0 + w - 98, y0 + 76, 98, 42, 'Name', C.white, C.slate900, C.slate300));

  const rows = [
    [
      ['December Food Bank Drive', 'Dec 1 — Dec 20, 2026', 'Help bless 100 local families in Balakong with groceries.', '#065F46', '#064E3B'],
      ['Baptism Class Registration', 'Dec 5 — Dec 18, 2026', 'Sign up for our 3-week baptism preparation class.', '#1E40AF', '#1E3A8A'],
      ['Youth Camp 2027 Early Bird', 'Dec 10 — Jan 15, 2027', 'Early bird pricing is open for ages 13–22. Reserve today.', '#9A3412', '#7C2D12'],
    ],
    [
      ['Sunday Parking Advisory', 'Dec 6 — Dec 27, 2026', 'Shuttle vans operate from the east lot starting 9:15 AM.', '#334155', '#0F172A'],
      ['Choir & Band Auditions', 'Jan 4 — Jan 18, 2027', 'Join our vocalists, musicians, and AV production crew.', '#6B21A8', '#3B0764'],
      ['Annual General Meeting', 'Jan 24, 2027', 'Members are invited to attend immediately after service.', '#B45309', '#78350F'],
    ],
  ];

  rows.forEach((row, ri) => {
    row.forEach(([title, range, desc, c1, c2], ci) => {
      const cx = x0 + ci * 377;
      const cy = y0 + 148 + ri * 344;
      push(r(cx, cy, 356, 320, C.white, 12, C.slate200));
      push(cover(cx, cy, 356, 150, c1, c2, 'ANNOUNCEMENT', range));
      push(badge(cx + 16, cy + 166, range, C.blueSoft, C.blueDark));
      push(t(cx + 16, cy + 214, title, 16, 700, C.slate900));
      push(t(cx + 16, cy + 240, desc, 12, 400, C.slate600));
      push(t(cx + 16, cy + 296, 'Read more →', 12, 700, C.orange));
      push(t(cx + 340, cy + 296, 'Edit • Delete', 11, 400, C.slate400, 'end'));
    });
  });
});

// ---------------------------------------------------------------------------
// 04A — Worship Songs
// ---------------------------------------------------------------------------
const s04a = appShell(960, 'Songs', ({ r, t, badge, btn, input, cover, push }, x0, y0, w) => {
  push(t(x0, y0 + 28, 'Worship Songs Library', 28, 900, C.slate900));
  push(t(x0, y0 + 52, 'Browse chord charts, lyrics, keys, and multilingual worship repertoire.', 14, 400, C.slate500));
  push(btn(x0 + w - 130, y0 + 8, 130, 40, '+ Add Song', C.orange, C.white));

  push(input(x0, y0 + 76, w - 170, 42, 'Search songs or authors...', false, '⌕'));
  push(input(x0 + w - 158, y0 + 76, 158, 42, 'Sort: Latest', false, '▾'));

  const rows = [
    [
      ['Goodness of God', 'Bethel Music • English', 'Key: A', true, '#4C1D95', '#2E1065'],
      ['恩典之路 (Path of Grace)', 'Stream of Praise • Chinese', 'Key: G', true, '#831843', '#500724'],
      ['Way Maker', 'Sinach • English', 'Key: E', false, '#0F766E', '#134E4A'],
    ],
    [
      ['Build My Life', 'Housefires • English', 'Key: G', false, '#1D4ED8', '#1E3A8A'],
      ['活出愛 (Live Out Love)', 'Stream of Praise • Chinese', 'Key: D', true, '#B45309', '#78350F'],
      ['Gratitude', 'Brandon Lake • English', 'Key: B', false, '#374151', '#111827'],
    ],
  ];

  rows.forEach((row, ri) => {
    row.forEach(([title, meta, keyTag, isNew, c1, c2], ci) => {
      const cx = x0 + ci * 377;
      const cy = y0 + 148 + ri * 284;
      push(r(cx, cy, 356, 258, C.white, 12, C.slate200));
      push(cover(cx, cy, 356, 150, c1, c2, keyTag, 'Chord Chart & Lyrics'));
      push(t(cx + 16, cy + 188, title, 16, 700, C.slate900));
      if (isNew) push(badge(cx + 286, cy + 170, 'NEW', C.danger, C.white));
      push(t(cx + 16, cy + 216, meta, 12, 400, C.slate500));
    });
  });
});

// ---------------------------------------------------------------------------
// 04B — Worship Band
// ---------------------------------------------------------------------------
const s04b = appShell(900, 'Worship Band', ({ r, t, btn, cover, push }, x0, y0, w) => {
  push(t(x0, y0 + 28, 'Worship Band & Ministry Roles', 28, 900, C.slate900));
  push(t(x0, y0 + 52, 'Manage musicians, vocalists, audio/visual crew, and role rosters.', 14, 400, C.slate500));
  push(r(x0 + w - 332, y0 + 8, 174, 40, C.slate200, 8));
  push(btn(x0 + w - 328, y0 + 12, 82, 32, 'Roles', C.charcoal, C.white));
  push(t(x0 + w - 202, y0 + 33, 'Members', 13, 600, C.slate700, 'middle'));
  push(btn(x0 + w - 144, y0 + 8, 144, 40, '+ Add Member', C.orange, C.white));

  const rows = [
    [
      ['Worship Leader', '4 Members', '#9A3412', '#431407'],
      ['Vocalist', '8 Members', '#831843', '#500724'],
      ['Acoustic Guitar', '5 Members', '#B45309', '#78350F'],
      ['Electric Guitar', '3 Members', '#4C1D95', '#2E1065'],
    ],
    [
      ['Bass', '3 Members', '#0F766E', '#134E4A'],
      ['Drums', '4 Members', '#1E3A8A', '#172554'],
      ['Keyboard', '5 Members', '#374151', '#111827'],
      ['PA & Projection', '6 Members', '#065F46', '#064E3B'],
    ],
  ];

  rows.forEach((row, ri) => {
    row.forEach(([role, cnt, c1, c2], ci) => {
      const cx = x0 + ci * 282;
      const cy = y0 + 96 + ri * 284;
      push(r(cx, cy, 262, 258, C.white, 12, C.slate200));
      push(cover(cx, cy, 262, 154, c1, c2, cnt, role));
      push(t(cx + 16, cy + 190, role, 16, 700, C.slate900));
      push(t(cx + 16, cy + 216, 'View roster & assign to services →', 12, 400, C.slate500));
    });
  });
});

// ---------------------------------------------------------------------------
// 04C — Worship Schedule & Planner
// ---------------------------------------------------------------------------
const s04c = appShell(900, 'Schedule', ({ r, t, badge, btn, input, push }, x0, y0, w) => {
  push(t(x0, y0 + 28, 'Worship Schedule & Service Planner', 28, 900, C.slate900));
  push(t(x0, y0 + 52, 'Assign band members, schedule rehearsals, and build Sunday setlists.', 14, 400, C.slate500));
  push(btn(x0 + w - 164, y0 + 8, 164, 40, '+ Plan New Service', C.orange, C.white));

  // Left Column: Upcoming Services
  const sy = y0 + 92;
  push(t(x0, sy, 'DECEMBER 2026', 12, 700, C.slate500, 'start', 1.2));

  const services = [
    ['Sunday Celebration Service', 'Dec 6, 2026 • 10:00 AM', ['Worship Leader: Rachel Lim', 'Keys: Grace Tan', 'Acoustic: Jonathan Chong', 'Drums: Marcus Lee']],
    ['Youth Prayer & Worship Night', 'Dec 11, 2026 • 8:00 PM', ['Worship Leader: David Ng', 'Electric: Samuel Koh', 'Bass: Esther Wong']],
  ];
  services.forEach(([title, dt, chips], i) => {
    const cy = sy + 20 + i * 212;
    push(r(x0, cy, 540, 192, C.white, 12, C.slate200));
    push(t(x0 + 20, cy + 36, title, 17, 700, C.slate900));
    push(t(x0 + 20, cy + 56, dt, 12, 400, C.slate500));
    push(btn(x0 + 402, cy + 20, 118, 36, 'Open Planner', C.blue, C.white));
    chips.forEach((ch, j) => {
      const bx = x0 + 20 + (j % 2) * 246;
      const by = cy + 92 + Math.floor(j / 2) * 36;
      push(badge(bx, by, ch, C.blueSoft, C.blueDark));
    });
  });

  // Right Column: Active Service Planner
  const px = x0 + 564;
  push(r(px, sy + 20, 546, 560, C.white, 12, C.orange, 1.5));
  push(t(px + 24, sy + 56, 'Service Planner — Dec 6', 18, 700, C.slate900));
  push(badge(px + 448, sy + 38, 'ACTIVE', C.orange, C.white));

  push(t(px + 24, sy + 96, 'Rehearsal Date & Time', 12, 600, C.slate600));
  push(input(px + 24, sy + 106, 240, 40, 'Sat, Dec 5 • 4:00 PM'));
  push(t(px + 280, sy + 96, 'Worship Leader', 12, 600, C.slate600));
  push(input(px + 280, sy + 106, 242, 40, 'Rachel Lim', false, '▾'));

  push(t(px + 24, sy + 184, 'Order of Worship / Setlist', 14, 700, C.slate900));
  push(btn(px + 412, sy + 162, 110, 34, '+ Add Song', C.white, C.slate900, C.slate200));

  const songs = [
    ['01', 'Goodness of God', 'Bethel Music', 'Key: A'],
    ['02', 'Way Maker', 'Sinach', 'Key: E'],
    ['03', '恩典之路 (Path of Grace)', 'Stream of Praise', 'Key: G'],
    ['04', 'Build My Life', 'Housefires', 'Key: G'],
  ];
  songs.forEach(([num, title, auth, keyTag], i) => {
    const ry = sy + 214 + i * 66;
    push(r(px + 24, ry, 498, 54, C.bgLight, 8));
    push(t(px + 40, ry + 32, num, 13, 900, C.orange));
    push(t(px + 72, ry + 24, title, 14, 700, C.slate900));
    push(t(px + 72, ry + 42, auth, 11, 400, C.slate500));
    push(badge(px + 436, ry + 15, keyTag, C.warningSoft, C.gold));
  });

  push(btn(px + 344, sy + 504, 178, 42, 'Save Service Plan', C.orange, C.white));
});

// ---------------------------------------------------------------------------
// 05 — Salvation Experience
// ---------------------------------------------------------------------------
const s05 = makeSvg(1440, 1840, C.black, ({ r, t, btn, input, grad, push }) => {
  // Hero
  push(`<g id="SalvationHero">`);
  push(r(0, 0, 1440, 500, grad('#1C1508', '#0A0A0A', true)));
  push(t(720, 118, 'A NEW BEGINNING WITH CHRIST', 12, 700, C.goldLight, 'middle', 3.5));
  push(t(720, 224, 'SALVATION', 92, 900, C.white, 'middle', -2));
  push(r(688, 250, 64, 3, grad(C.gold, C.goldLight), 2));
  push(t(720, 296, 'Discover the love of God, the hope found in Jesus, and how you can begin a new life today.', 18, 400, C.slate300, 'middle'));
  push(btn(590, 344, 260, 50, 'MAKE A COMMITMENT', grad(C.gold, C.goldLight), C.black, '', 25));
  push(`</g>`);

  // Teaching Steps
  push(`<g id="SalvationTeaching">`);
  push(t(720, 560, 'THE GOSPEL JOURNEY', 12, 700, C.gold, 'middle', 3));
  push(t(720, 602, 'Four Truths That Change Everything', 32, 900, C.white, 'middle'));
  const steps = [
    ['01', 'God Loves You', 'You were created with purpose and', 'unconditional love by a Father who', 'knows you by name.'],
    ['02', 'Our Separation', 'Sin and brokenness separate us', 'from God, leaving a void nothing', 'else can truly satisfy.'],
    ['03', 'Jesus Made a Way', 'Jesus gave His life on the cross', 'and rose again so we could be', 'forgiven and restored.'],
    ['04', 'Respond in Faith', 'Salvation is a free gift—believe', 'in Jesus, turn to Him, and invite', 'Him to lead your life.'],
  ];
  steps.forEach(([num, title, l1, l2, l3], i) => {
    const cx = 120 + i * 305;
    const cy = 636;
    push(r(cx, cy, 285, 220, '#141416', 12, '#27272A'));
    push(t(cx + 24, cy + 50, num, 28, 900, C.goldLight));
    push(t(cx + 24, cy + 84, title, 17, 700, C.white));
    push(t(cx + 24, cy + 116, l1, 13, 400, C.slate400));
    push(t(cx + 24, cy + 138, l2, 13, 400, C.slate400));
    push(t(cx + 24, cy + 160, l3, 13, 400, C.slate400));
  });
  push(`</g>`);

  // FAQ
  push(`<g id="SalvationFAQ">`);
  push(t(720, 932, 'Frequently Asked Questions', 28, 900, C.white, 'middle'));
  push(r(280, 964, 880, 114, '#141416', 12, C.gold));
  push(t(304, 1000, 'Do I need to have my whole life figured out first?', 15, 700, C.white));
  push(t(1136, 1000, '−', 18, 700, C.goldLight, 'end'));
  push(t(304, 1030, 'Not at all. God invites you to come just as you are—faith is a journey of growing with Him and a caring church family.', 13, 400, C.slate400));

  push(r(280, 1094, 880, 62, '#141416', 12, '#27272A'));
  push(t(304, 1130, 'What happens after I pray the prayer of commitment?', 15, 700, C.white));
  push(t(1136, 1130, '+', 18, 700, C.goldLight, 'end'));

  push(r(280, 1172, 880, 62, '#141416', 12, '#27272A'));
  push(t(304, 1208, 'Can someone from Power Station pray with me?', 15, 700, C.white));
  push(t(1136, 1208, '+', 18, 700, C.goldLight, 'end'));
  push(`</g>`);

  // Commitment Form
  push(`<g id="CommitmentForm">`);
  push(r(340, 1296, 760, 464, '#141416', 16, C.gold));
  push(t(384, 1344, 'TAKE YOUR NEXT STEP', 11, 700, C.goldLight, 'start', 2.5));
  push(t(384, 1384, 'I Decided to Follow Jesus', 28, 900, C.white));
  push(t(384, 1412, 'Share your decision so our pastors can celebrate with you, pray for you, and send a welcome guide.', 13, 400, C.slate400));
  push(input(384, 1442, 672, 46, 'Full Name', true));
  push(input(384, 1504, 328, 46, 'Email Address', true));
  push(input(728, 1504, 328, 46, 'Phone / WhatsApp Number', true));
  push(input(384, 1566, 672, 76, 'Prayer request or questions (optional)...', true));
  push(btn(384, 1666, 250, 48, 'SUBMIT MY COMMITMENT', grad(C.gold, C.goldLight), C.black, '', 24));
  push(`</g>`);
});

// ---------------------------------------------------------------------------
// 06A & 06B — Auth (Login & Sign Up)
// ---------------------------------------------------------------------------
function makeAuthSvg(isLogin) {
  return makeSvg(1440, 900, '#121215', ({ r, t, badge, btn, input, grad, push }) => {
    push(r(0, 0, 1440, 900, grad('#111114', '#1F1B18')));
    push(`<g id="AuthSplitCard">`);
    push(r(240, 150, 960, 600, C.white, 20));
    push(r(240, 150, 440, 600, grad('#1A1A1F', '#2E160B', true), 20));
    push(r(660, 150, 20, 600, '#241812'));

    push(badge(288, 300, 'POWER STATION • LCMS BALAKONG', C.orange, C.white));
    push(t(288, 374, isLogin ? 'Welcome Back' : 'Join Us Today', 38, 900, C.white));
    push(t(288, 412, isLogin ? 'Sign in to discover upcoming events, view your' : 'Create your account to unlock community events,', 14, 400, C.slate300));
    push(t(288, 434, isLogin ? 'worship schedule, and connect with our church.' : 'worship resources, and ministry tools.', 14, 400, C.slate300));

    const fx = 728;
    let fy = isLogin ? 240 : 210;
    push(t(fx, fy, isLogin ? 'Login' : 'Create Account', 28, 900, C.slate900));
    push(t(fx, fy + 26, isLogin ? 'Please enter your details to continue.' : 'Fill in your details to get started.', 13, 400, C.slate500));
    fy += 58;

    if (!isLogin) {
      push(t(fx, fy, 'Username', 12, 600, C.slate700));
      push(input(fx, fy + 10, 424, 44, 'Enter your username'));
      fy += 74;
    }
    push(t(fx, fy, 'Email Address', 12, 600, C.slate700));
    push(input(fx, fy + 10, 424, 44, 'you@example.com'));
    fy += 74;

    push(t(fx, fy, 'Password', 12, 600, C.slate700));
    push(input(fx, fy + 10, 424, 44, '••••••••••••', false, 'Show'));
    fy += 72;

    if (isLogin) {
      push(t(fx + 424, fy, 'Forgot password?', 12, 600, C.orange, 'end'));
      fy += 24;
    }

    push(btn(fx, fy, 424, 46, isLogin ? 'Sign In' : 'Create Account', C.orange, C.white));
    push(t(fx + 212, fy + 82, isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in', 13, 500, C.slate500, 'middle'));
    push(`</g>`);
  });
}

const screens = [
  ['00-design-system.svg', '00 — Design System & Tokens', s00],
  ['01-home-dashboard.svg', '01 — Home Dashboard', s01],
  ['02-events.svg', '02 — Events', s02],
  ['03-news.svg', '03 — News & Announcements', s03],
  ['04a-worship-songs.svg', '04A — Worship Songs', s04a],
  ['04b-worship-band.svg', '04B — Worship Band', s04b],
  ['04c-worship-schedule-planner.svg', '04C — Worship Schedule & Planner', s04c],
  ['05-salvation.svg', '05 — Salvation Experience', s05],
  ['06a-auth-login.svg', '06A — Auth (Login)', makeAuthSvg(true)],
  ['06b-auth-signup.svg', '06B — Auth (Sign Up)', makeAuthSvg(false)],
];

for (const [filename, _title, svg] of screens) {
  fs.writeFileSync(path.join(SVG_DIR, filename), svg, 'utf8');
}

// Generate single self-contained HTML showcase (for browser preview or html.to.design)
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Power Station (BLK Project) — Full App UI Screens</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 40px;
      background: #18181b;
      color: #f4f4f5;
      font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif;
    }
    header {
      max-width: 1440px;
      margin: 0 auto 36px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      padding-bottom: 20px;
      border-bottom: 1px solid #27272a;
    }
    h1 { margin: 0; font-size: 24px; font-weight: 900; }
    .hint { color: #a1a1aa; font-size: 13px; margin-top: 4px; }
    .screen {
      max-width: 1440px;
      margin: 0 auto 56px;
    }
    .screen-label {
      font-size: 13px;
      font-weight: 700;
      color: #FE5708;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-bottom: 12px;
    }
    .frame-wrap {
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      border: 1px solid #27272a;
      background: #0a0a0a;
    }
    .frame-wrap svg {
      display: block;
      width: 100%;
      height: auto;
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Power Station (LCMS Balakong) — Full App UI</h1>
      <div class="hint">10 screens • Drag any SVG from <code>figma-export/svg/</code> straight onto figma.com, or import this HTML via html.to.design</div>
    </div>
  </header>
  ${screens
    .map(
      ([file, title, svg]) =>
        `<section class="screen" id="${file.replace('.svg', '')}">\n` +
        `  <div class="screen-label">${esc(title)}</div>\n` +
        `  <div class="frame-wrap">\n${svg}\n  </div>\n` +
        `</section>`
    )
    .join('\n')}
</body>
</html>
`;

fs.writeFileSync(path.join(OUT_DIR, 'power-station-ui.html'), html, 'utf8');
console.log(`Generated ${screens.length} SVG files in figma-export/svg/ and figma-export/power-station-ui.html`);

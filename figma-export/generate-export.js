// Generates drag-and-drop editable SVG files for figma.com
// AND a self-contained HTML showcase for Power Station (活力站)
// Mode 1: Client Mode PWA (/*, 390x844, 5 screens)
// Mode 2: Church Admin Studio (/studio/*, 1440x900, 5 screens)

const fs = require('fs');
const path = require('path');

const OUT_DIR = __dirname;
const SVG_DIR = path.join(OUT_DIR, 'svg');
fs.rmSync(SVG_DIR, { recursive: true, force: true });
fs.mkdirSync(SVG_DIR, { recursive: true });

const C = {
  orange: '#FE5708',
  orangeSoft: '#FFF1EB',
  gold: '#B87D00',
  goldLight: '#F5C842',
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
  dangerSoft: '#FFE8EA',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warningSoft: '#FEF3C7',
  purple: '#7C3AED',
  purpleSoft: '#F3E8FF',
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

  const t = (x, y, text, size = 13, weight = 400, fill = C.slate900, anchor = 'start', ls = 0) =>
    `<text x="${x}" y="${y}" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"` +
    (ls ? ` letter-spacing="${ls}"` : '') +
    `>${esc(text)}</text>`;

  const circ = (cx, cy, rad, fill) => `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}"/>`;

  const badge = (x, y, label, bgFill, textFill, fixedW) => {
    const w = fixedW || Math.max(48, label.length * 6.8 + 18);
    return (
      `<g id="Badge">` +
      r(x, y, w, 22, bgFill, 11) +
      t(x + w / 2, y + 15, label, 10, 700, textFill, 'middle') +
      `</g>`
    );
  };

  const btn = (x, y, w, h, label, bgFill, textFill, stroke = '', rx = 8) =>
    `<g id="Button">` +
    r(x, y, w, h, bgFill, rx, stroke) +
    t(x + w / 2, y + h / 2 + 4, label, 12, 700, textFill, 'middle') +
    `</g>`;

  const input = (x, y, w, h, placeholder, dark = false, trailing = '') =>
    `<g id="Input">` +
    r(x, y, w, h, dark ? '#18181B' : C.white, 8, dark ? '#3F3F46' : C.slate300) +
    t(x + 12, y + h / 2 + 4, placeholder, 12, 400, dark ? C.slate400 : C.slate500) +
    (trailing ? t(x + w - 12, y + h / 2 + 4, trailing, 11, 500, C.slate400, 'end') : '') +
    `</g>`;

  const ctx = { grad, r, t, circ, badge, btn, input, push: (s) => body.push(s) };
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

// ---------------------------------------------------------------------------
// 00 — Design System & Two-Mode Architecture (1440 x 860)
// ---------------------------------------------------------------------------
const s00 = makeSvg(1440, 860, C.white, ({ r, t, badge, btn, grad, push }) => {
  push(badge(48, 44, 'PURE WEB & PWA • NO NATIVE APP', C.orange, C.white));
  push(t(48, 102, 'Power Station (活力站) — Design System & Architecture', 34, 900, C.slate900));
  push(t(48, 130, 'Two-mode web architecture for LCMS Balakong: Mobile-first Client PWA (/*) + Role-gated Church Admin Studio (/studio/*).', 14, 400, C.slate500));

  // Two-mode cards
  push(r(48, 166, 660, 152, C.white, 14, C.orange, 1.5));
  push(badge(72, 188, 'CLIENT MODE (/*) • 390×844 PWA', C.orangeSoft, C.orange));
  push(t(72, 236, 'Mobile-First Church Companion', 18, 700, C.slate900));
  push(t(72, 264, '5 Bottom Tabs: Home (Next Service, Worship RSVP, News) • Events (1-Tap RSVP + QR Pass)', 12, 400, C.slate600));
  push(t(72, 286, 'Teaching (YouTube, Drive PDF, Notes, Chords) • Gallery (Drive Albums) • Connect (Salvation)', 12, 400, C.slate600));

  push(r(732, 166, 660, 152, C.white, 14, C.charcoal, 1.5));
  push(badge(756, 188, 'CHURCH ADMIN STUDIO (/studio/*) • 1440×900', C.charcoal, C.white));
  push(t(756, 236, 'Role-Gated Ministry Operations Dashboard', 18, 700, C.slate900));
  push(t(756, 264, '5 Studio Views: Overview & Member Approvals • Worship & Rehearsal Planner', 12, 400, C.slate600));
  push(t(756, 286, 'Browser QR Check-In Scanner • Teaching/News/Album CMS • Next-Step CRM & Web Push', 12, 400, C.slate600));

  // Color swatches
  push(t(48, 372, 'Brand & Semantic Color Tokens', 18, 700, C.slate900));
  const swatches = [
    ['Power Orange', C.orange],
    ['Salvation Gold', C.gold],
    ['Gold Glow', C.goldLight],
    ['Action Blue', C.blue],
    ['Studio Charcoal', C.charcoal],
    ['Salvation Black', C.black],
    ['Surface Light', C.bgLight],
    ['Success Green', C.success],
    ['Danger Red', C.danger],
    ['Drive Purple', C.purple],
  ];
  swatches.forEach(([name, hex], i) => {
    const x = 48 + i * 135;
    push(r(x, 392, 122, 112, C.white, 10, C.slate200));
    push(r(x, 392, 122, 64, hex, 10));
    push(r(x, 446, 122, 10, hex));
    push(t(x + 10, 476, name, 11, 700, C.slate900));
    push(t(x + 10, 494, hex, 10, 400, C.slate500));
  });

  // Buttons & Badges
  push(r(48, 544, 660, 260, C.white, 14, C.slate200));
  push(t(72, 580, 'Action Buttons', 15, 700, C.slate900));
  push(btn(72, 600, 120, 38, '1-Tap RSVP', C.orange, C.white));
  push(btn(204, 600, 134, 38, 'Confirm Serving', C.success, C.white));
  push(btn(350, 600, 124, 38, 'Open Scanner', C.blue, C.white));
  push(btn(486, 600, 178, 38, 'MAKE A COMMITMENT', grad(C.gold, C.goldLight), C.black, '', 19));

  push(t(72, 684, 'Status & Role Badges', 15, 700, C.slate900));
  push(badge(72, 702, 'Confirmed ✓', C.successSoft, C.success));
  push(badge(176, 702, 'Pending Approval', C.warningSoft, C.gold));
  push(badge(304, 702, 'QR Verified', C.blueSoft, C.blueDark));
  push(badge(402, 702, 'Worship Leader', C.purpleSoft, C.purple));
  push(badge(526, 702, 'Web Push Ready', C.orangeSoft, C.orange));

  push(r(732, 544, 660, 260, C.white, 14, C.slate200));
  push(t(756, 580, 'Typography Scale (Inter + 中文)', 15, 700, C.slate900));
  push(t(756, 626, 'Power Station 活力站 — 32px Black', 28, 900, C.slate900));
  push(t(756, 666, 'Sunday Celebration Service — 20px Bold', 20, 700, C.slate900));
  push(t(756, 702, 'Worship Serving RSVP • Acoustic Guitar — 15px SemiBold', 15, 600, C.slate700));
  push(t(756, 736, 'Body copy for sermons, announcements, and CRM notes — 13px Regular', 13, 400, C.slate500));
  push(t(756, 770, 'EYEBROW / STATUS LABEL — 11PX BOLD UPPERCASE', 11, 700, C.orange, 'start', 1));
});

// ---------------------------------------------------------------------------
// Mode 1: Client Mode PWA Shell (390 x 844)
// ---------------------------------------------------------------------------
function pwaShell(activeTab, dark, drawBody) {
  return makeSvg(390, 844, dark ? C.black : C.bgLight, (ctx) => {
    const { r, t, badge, grad, push } = ctx;
    // Header
    push(`<g id="PWAHeader">`);
    push(r(0, 0, 390, 88, dark ? '#111114' : C.white, 0, dark ? '#27272A' : C.slate200));
    push(t(18, 22, '9:41', 11, 700, dark ? C.white : C.slate900));
    push(t(372, 22, 'PWA • powerstation.my', 10, 500, C.slate400, 'end'));
    push(r(18, 42, 28, 28, grad(C.orange, C.goldLight), 8));
    push(t(32, 61, '活', 13, 900, C.black, 'middle'));
    push(t(54, 55, 'Power Station 活力站', 14, 900, dark ? C.white : C.slate900));
    push(t(54, 70, 'LCMS Balakong', 10, 400, C.slate500));
    push(badge(282, 46, 'EN / 中', dark ? '#27272A' : C.slate100, dark ? C.white : C.slate700, 52));
    push(badge(340, 46, '🔔', dark ? '#27272A' : C.orangeSoft, C.orange, 32));
    push(`</g>`);

    // Body (y = 102..766)
    push(`<g id="PWAContent">`);
    drawBody(ctx);
    push(`</g>`);

    // Bottom 5-Tab Bar
    push(`<g id="BottomTabBar">`);
    push(r(0, 772, 390, 72, dark ? '#111114' : C.white, 0, dark ? '#27272A' : C.slate200));
    const tabs = [
      ['Home', '⌂'],
      ['Events', '◷'],
      ['Teaching', '▶'],
      ['Gallery', '◫'],
      ['Connect', '✦'],
    ];
    tabs.forEach(([label, icon], i) => {
      const cx = 39 + i * 78;
      const act = label === activeTab;
      push(t(cx, 800, icon, 16, 700, act ? C.orange : C.slate400, 'middle'));
      push(t(cx, 820, label, 10, act ? 700 : 500, act ? C.orange : C.slate500, 'middle'));
    });
    push(`</g>`);
  });
}

// PWA 01 — Home
const pwa01 = pwaShell('Home', false, ({ r, t, badge, btn, grad, push }) => {
  // Next Service
  push(r(16, 104, 358, 152, grad('#18181B', '#3B1808'), 16));
  push(badge(32, 120, 'NEXT SERVICE • IN 2 DAYS', C.orange, C.white));
  push(t(358, 135, '10:00 AM', 11, 700, C.goldLight, 'end'));
  push(t(32, 172, 'Sunday Celebration Service', 18, 900, C.white));
  push(t(32, 194, 'Sun, Dec 6 • Main Sanctuary, LCMS Balakong', 12, 400, C.slate300));
  push(btn(32, 210, 156, 32, '1-Tap Check-In Pass', C.orange, C.white));
  push(btn(198, 210, 84, 32, 'Setlist', C.white, C.slate900));

  // Worship Serving RSVP
  push(r(16, 272, 358, 126, C.white, 14, C.blue, 1.5));
  push(t(32, 298, 'Your Worship Serving RSVP', 14, 700, C.slate900));
  push(badge(262, 282, 'Awaiting RSVP', C.warningSoft, C.gold, 96));
  push(t(32, 324, 'Role: Acoustic Guitar • Sun, Dec 6 (Rehearsal Sat 4 PM)', 11, 400, C.slate600));
  push(btn(32, 344, 216, 36, '✓ Confirm Serving', C.success, C.white));
  push(btn(258, 344, 100, 36, '✕ Decline', C.dangerSoft, C.danger));

  // News
  push(t(16, 434, 'Latest News 教会消息', 15, 700, C.slate900));
  push(t(374, 434, 'View all →', 11, 600, C.orange, 'end'));
  const news = [
    ['December Food Bank Drive', 'Dec 1 – Dec 20 • Bless 100 local families', 'OUTREACH'],
    ['Baptism Class Registration Open', 'Starts Dec 12 • Sign up with Ps. Daniel', 'MINISTRY'],
    ['Christmas Eve Candlelight Service', 'Dec 24, 7:30 PM • Invite friends & family', 'SPECIAL'],
  ];
  news.forEach(([title, sub, tag], i) => {
    const y = 450 + i * 74;
    push(r(16, y, 358, 64, C.white, 12, C.slate200));
    push(t(30, y + 26, title, 13, 700, C.slate900));
    push(badge(290, y + 12, tag, C.slate100, C.slate700, 72));
    push(t(30, y + 48, sub, 11, 400, C.slate500));
  });
});

// PWA 02 — Events & QR Pass
const pwa02 = pwaShell('Events', false, ({ r, t, badge, btn, grad, push }) => {
  push(badge(16, 104, 'Upcoming (6)', C.charcoal, C.white, 96));
  push(badge(120, 104, 'My RSVPs (2)', C.orangeSoft, C.orange, 96));
  push(badge(224, 104, 'Past', C.slate100, C.slate600, 56));

  push(r(16, 140, 358, 100, C.white, 14, C.slate200));
  push(badge(30, 154, 'DEC 24 • 7:30 PM', C.orangeSoft, C.orange, 116));
  push(badge(286, 154, 'Going ✓', C.successSoft, C.success, 74));
  push(t(30, 200, 'Christmas Eve Candlelight Service', 15, 700, C.slate900));
  push(t(30, 222, 'Main Sanctuary • 84 attending', 11, 400, C.slate500));

  // QR Pass
  push(r(16, 256, 358, 326, grad('#18181B', '#26262A', true), 16, C.orange, 1.5));
  push(t(32, 286, 'PWA CHECK-IN PASS', 10, 700, C.goldLight, 'start', 1.2));
  push(badge(256, 270, 'READY TO SCAN', C.success, C.white, 102));
  push(r(121, 310, 148, 148, C.white, 12));
  push(r(145, 324, 100, 100, C.charcoal, 6));
  push(t(195, 444, 'BLK-2026-0849', 10, 700, C.slate700, 'middle'));
  push(t(195, 492, 'Jonathan Chong • Member', 14, 700, C.white, 'middle'));
  push(t(195, 514, 'Show this QR pass to the usher at the entrance.', 11, 400, C.slate400, 'middle'));

  // Event 2
  push(r(16, 598, 358, 80, C.white, 14, C.slate200));
  push(t(30, 632, 'Youth Prayer & Worship Night', 14, 700, C.slate900));
  push(t(30, 654, 'Fri, Dec 11 • 8:00 PM • Youth Hall', 11, 400, C.slate500));
  push(btn(266, 622, 94, 34, '1-Tap RSVP', C.orange, C.white));
});

// PWA 03 — Teaching
const pwa03 = pwaShell('Teaching', false, ({ r, t, circ, badge, btn, grad, push }) => {
  // YouTube Embed
  push(r(16, 104, 358, 176, grad('#1E1B4B', '#0F172A'), 14));
  push(badge(30, 118, 'YOUTUBE • 42:18', C.danger, C.white, 112));
  push(circ(195, 190, 24, C.orange));
  push(t(197, 196, '▶', 16, 700, C.white, 'middle'));
  push(t(30, 262, 'Walking in Unshakeable Hope • Ps. Daniel Tan', 13, 700, C.white));

  // Drive PDF
  push(r(16, 294, 358, 66, C.white, 12, C.slate200));
  push(t(30, 322, '📄 Small Group Study Guide (PDF)', 13, 700, C.slate900));
  push(t(30, 342, 'Google Drive • Romans 8 • EN & 中文', 11, 400, C.slate500));
  push(btn(282, 310, 78, 34, 'Open PDF', C.blue, C.white));

  // Sermon Notes
  push(r(16, 374, 358, 112, C.white, 12, C.slate200));
  push(t(30, 400, 'Sermon Notes 讲道笔记', 14, 700, C.slate900));
  push(t(30, 426, '1. Hope is anchored in God’s promise (Rom 8:28).', 12, 400, C.slate700));
  push(t(30, 450, '2. Community strengthens faith when we carry', 12, 400, C.slate700));
  push(t(30, 468, '    one another’s burdens in love.', 12, 400, C.slate700));

  // Setlist & Chords
  push(r(16, 500, 358, 186, C.white, 12, C.slate200));
  push(t(30, 526, 'Sunday Setlist & Chords 敬拜诗歌', 14, 700, C.slate900));
  const songs = [
    ['Goodness of God', 'Key: A'],
    ['恩典之路 (Path of Grace)', 'Key: G'],
    ['Way Maker', 'Key: E'],
  ];
  songs.forEach(([title, key], i) => {
    const y = 544 + i * 44;
    push(r(28, y, 334, 36, C.bgLight, 8));
    push(t(40, y + 22, title, 12, 600, C.slate900));
    push(badge(234, y + 7, key, C.warningSoft, C.gold, 54));
    push(t(350, y + 22, 'Chords →', 11, 700, C.orange, 'end'));
  });
});

// PWA 04 — Gallery
const pwa04 = pwaShell('Gallery', false, ({ r, t, badge, grad, push }) => {
  push(t(16, 124, 'Photo Albums 活动相册', 18, 900, C.slate900));
  push(t(16, 144, 'Synced directly from Power Station Google Drive', 12, 400, C.slate500));

  push(badge(16, 160, 'All Albums', C.charcoal, C.white, 82));
  push(badge(106, 160, 'Sunday', C.slate100, C.slate700, 64));
  push(badge(178, 160, 'Youth', C.slate100, C.slate700, 56));
  push(badge(242, 160, 'Outreach', C.slate100, C.slate700, 74));

  const albums = [
    ['Christmas Outreach', '48 photos • Dec 2026', '#7C2D12', '#431407'],
    ['Youth Camp 2026', '120 photos • Nov 2026', '#1E3A8A', '#172554'],
    ['Baptism Sunday', '64 photos • Oct 2026', '#065F46', '#064E3B'],
    ['Worship Night', '36 photos • Oct 2026', '#581C87', '#3B0764'],
    ['Family Picnic', '52 photos • Sep 2026', '#0369A1', '#0C4A6E'],
    ['Anniversary 2026', '95 photos • Aug 2026', '#9A3412', '#431407'],
  ];
  albums.forEach(([title, meta, c1, c2], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 16 + col * 185;
    const y = 198 + row * 182;
    push(r(x, y, 173, 168, C.white, 12, C.slate200));
    push(r(x, y, 173, 108, grad(c1, c2), 12));
    push(r(x, y + 96, 173, 12, grad(c1, c2)));
    push(badge(x + 10, y + 10, 'DRIVE', C.black, C.white, 52));
    push(t(x + 12, y + 132, title, 13, 700, C.slate900));
    push(t(x + 12, y + 152, meta, 10, 400, C.slate500));
  });
});

// PWA 05 — Connect & Salvation
const pwa05 = pwaShell('Connect', true, ({ r, t, btn, grad, push }) => {
  push(r(16, 104, 358, 224, grad('#1C1508', '#0A0A0A', true), 18, C.gold, 1.5));
  push(t(36, 136, 'NEXT STEP • 认识救恩', 10, 700, C.goldLight, 'start', 1.6));
  push(t(36, 172, 'Begin a New Life in Christ', 22, 900, C.white));
  push(t(36, 202, 'Have questions about faith or ready to say yes to', 12, 400, C.slate300));
  push(t(36, 222, 'Jesus? Let our pastors pray & walk with you.', 12, 400, C.slate300));
  push(btn(36, 254, 240, 44, 'I DECIDED TO FOLLOW JESUS', grad(C.gold, C.goldLight), C.black, '', 22));

  push(t(16, 364, 'Connect With Power Station', 15, 700, C.white));
  const items = [
    ['🙏 Submit a Prayer Request', 'Shared confidentially with our pastoral team', 'Open →'],
    ['👥 Join a Cell Group 小组', 'Weekly fellowship in Balakong & Cheras', 'Join →'],
    ['🎸 Serve in Worship & Media', 'Musicians, vocalists, PA & projection crew', 'Apply →'],
    ['💬 Message a Pastor', 'Questions, baptism, or pastoral care', 'Chat →'],
  ];
  items.forEach(([title, sub, cta], i) => {
    const y = 382 + i * 78;
    push(r(16, y, 358, 66, '#141416', 12, '#27272A'));
    push(t(32, y + 28, title, 13, 700, C.white));
    push(t(32, y + 48, sub, 11, 400, C.slate400));
    push(t(358, y + 38, cta, 12, 700, C.goldLight, 'end'));
  });
});

// ---------------------------------------------------------------------------
// Mode 2: Church Admin Studio Shell (/studio/*, 1440 x 900)
// ---------------------------------------------------------------------------
function studioShell(activeKey, roleLabel, drawMain) {
  return makeSvg(1440, 900, C.bgLight, (ctx) => {
    const { r, t, badge, grad, push } = ctx;
    // Sidebar
    push(`<g id="StudioSidebar">`);
    push(r(0, 0, 256, 900, C.charcoal));
    push(r(16, 24, 32, 32, grad(C.orange, C.goldLight), 8));
    push(t(32, 45, '活', 15, 900, C.black, 'middle'));
    push(t(58, 38, 'POWER STATION', 15, 900, C.white));
    push(t(58, 54, 'Admin Studio (/studio)', 11, 400, C.slate400));
    push(badge(16, 68, 'ROLE: ' + roleLabel, C.orange, C.white, 150));

    const nav = [
      ['Overview', 'Overview & Approvals'],
      ['Worship', 'Worship & Rehearsal'],
      ['Scanner', 'QR Check-In Scanner'],
      ['CMS', 'Teaching, News & Albums'],
      ['CRM', 'Next-Step CRM & Push'],
    ];
    nav.forEach(([k, label], i) => {
      const y = 114 + i * 46;
      const act = k === activeKey;
      if (act) push(r(16, y, 224, 38, C.orange, 8));
      push(t(28, y + 24, label, 13, act ? 700 : 500, act ? C.white : C.slate400));
    });

    push(r(16, 834, 224, 40, '#26262A', 8));
    push(t(28, 859, '↗ Open Client PWA (/*)', 12, 600, C.white));
    push(`</g>`);

    // TopBar
    push(`<g id="StudioTopBar">`);
    push(r(256, 0, 1184, 58, C.white, 0, C.slate200));
    push(t(288, 34, '/studio/' + activeKey.toLowerCase(), 12, 600, C.slate500));
    push(badge(1148, 18, 'EN / 简体中文', C.slate100, C.slate700, 96));
    push(t(1408, 34, 'Ps. Daniel Tan (Admin)', 13, 600, C.slate900, 'end'));
    push(`</g>`);

    // Content (x=288, y=84, w=1120)
    push(`<g id="StudioContent">`);
    drawMain(ctx, 288, 84, 1120);
    push(`</g>`);
  });
}

// Studio 01 — Overview & Approvals
const st01 = studioShell('Overview', 'ADMIN / LEADER', ({ r, t, badge, btn, input, push }, x0, y0, w) => {
  push(t(x0, y0 + 24, 'Studio Overview & Member Approvals', 24, 900, C.slate900));
  push(t(x0, y0 + 46, 'Monitor Sunday attendance, approve new PWA accounts, and manage ministry access.', 13, 400, C.slate500));
  push(btn(x0 + w - 134, y0 + 6, 134, 38, '+ Invite Leader', C.orange, C.white));

  const kpis = [
    ['Pending Approvals', '6', 'Requires admin review', C.orange],
    ['Sunday RSVPs (Dec 6)', '118', '+14% vs last week', C.blue],
    ['Worship Volunteers', '34', '8/8 roles filled', C.success],
    ['Salvation Decisions', '24', '5 awaiting follow-up', C.gold],
  ];
  kpis.forEach(([lbl, val, sub, col], i) => {
    const x = x0 + i * 285;
    push(r(x, y0 + 74, 265, 118, C.white, 12, C.slate200));
    push(t(x + 20, y0 + 102, lbl, 12, 600, C.slate500));
    push(t(x + 20, y0 + 144, val, 34, 900, col));
    push(t(x + 20, y0 + 172, sub, 11, 400, C.slate500));
  });

  // Approvals Table
  push(r(x0, y0 + 216, w, 550, C.white, 14, C.slate200));
  push(t(x0 + 24, y0 + 252, 'Pending Member Approvals Queue (6)', 16, 700, C.slate900));
  push(input(x0 + w - 280, y0 + 228, 256, 36, 'Filter by name or email...', false, '⌕'));

  const rows = [
    ['Emily Tan', 'emily.tan@gmail.com', 'Dec 4, 2026', 'Member'],
    ['Joshua Lim', 'joshua.lim@outlook.com', 'Dec 4, 2026', 'Worship Team'],
    ['Grace Wong', 'grace.wong@gmail.com', 'Dec 3, 2026', 'Member'],
    ['Caleb Chong', 'caleb.c@gmail.com', 'Dec 2, 2026', 'Media / PA'],
    ['Hannah Lee', 'hannah.lee@gmail.com', 'Dec 1, 2026', 'Editor'],
  ];
  rows.forEach(([name, email, dt, role], i) => {
    const ry = y0 + 286 + i * 74;
    push(r(x0 + 24, ry, w - 48, 60, C.bgLight, 10));
    push(t(x0 + 40, ry + 26, name, 13, 700, C.slate900));
    push(t(x0 + 40, ry + 44, email, 11, 400, C.slate500));
    push(t(x0 + 360, ry + 35, 'Applied ' + dt, 12, 400, C.slate500));
    push(badge(x0 + 570, ry + 19, 'Role: ' + role + ' ▾', C.blueSoft, C.blueDark, 150));
    push(btn(x0 + w - 216, ry + 14, 90, 32, 'Approve', C.success, C.white));
    push(btn(x0 + w - 116, ry + 14, 76, 32, 'Reject', C.dangerSoft, C.danger));
  });
});

// Studio 02 — Worship & Rehearsal Planner
const st02 = studioShell('Worship', 'WORSHIP LEADER', ({ r, t, badge, btn, push }, x0, y0, w) => {
  push(t(x0, y0 + 24, 'Worship & Rehearsal Planner', 24, 900, C.slate900));
  push(t(x0, y0 + 46, 'Sunday Celebration Service — Dec 6, 2026 • Rehearsal: Sat Dec 5, 4:00 PM', 13, 400, C.slate500));
  push(btn(x0 + w - 278, y0 + 6, 154, 38, 'Notify Team via Push', C.blue, C.white));
  push(btn(x0 + w - 112, y0 + 6, 112, 38, 'Save Plan', C.orange, C.white));

  // Left: Band Roster
  push(r(x0, y0 + 74, 548, 690, C.white, 14, C.slate200));
  push(t(x0 + 20, y0 + 108, 'Band Roster & Serving RSVPs', 16, 700, C.slate900));
  push(badge(x0 + 416, y0 + 92, '6/7 Confirmed', C.successSoft, C.success, 112));
  const roster = [
    ['Worship Leader', 'Rachel Lim', 'Confirmed ✓', C.successSoft, C.success],
    ['Vocalist', 'Sarah Koh', 'Confirmed ✓', C.successSoft, C.success],
    ['Keyboard', 'Grace Tan', 'Confirmed ✓', C.successSoft, C.success],
    ['Acoustic Guitar', 'Jonathan Chong', 'Pending RSVP', C.warningSoft, C.gold],
    ['Electric Guitar', 'Samuel Ng', 'Confirmed ✓', C.successSoft, C.success],
    ['Drums', 'Marcus Lee', 'Confirmed ✓', C.successSoft, C.success],
    ['PA & Projection', 'David Yap', 'Confirmed ✓', C.successSoft, C.success],
  ];
  roster.forEach(([role, person, st, bg, fg], i) => {
    const ry = y0 + 136 + i * 68;
    push(r(x0 + 20, ry, 508, 56, C.bgLight, 10));
    push(t(x0 + 36, ry + 22, role, 11, 700, C.slate500));
    push(t(x0 + 36, ry + 42, person, 13, 700, C.slate900));
    push(badge(x0 + 404, ry + 17, st, bg, fg, 108));
  });

  // Right: Setlist & Chords
  const rx = x0 + 572;
  push(r(rx, y0 + 74, 548, 690, C.white, 14, C.slate200));
  push(t(rx + 20, y0 + 108, 'Order of Worship & Chords', 16, 700, C.slate900));
  push(btn(rx + 428, y0 + 86, 100, 32, '+ Add Song', C.white, C.slate900, C.slate200));

  const songs = [
    ['01', 'Goodness of God', 'Bethel Music • 63 BPM', 'Key: A'],
    ['02', 'Way Maker', 'Sinach • 68 BPM', 'Key: E'],
    ['03', '恩典之路 (Path of Grace)', 'Stream of Praise • 72 BPM', 'Key: G'],
    ['04', 'Build My Life', 'Housefires • 70 BPM', 'Key: G'],
  ];
  songs.forEach(([num, title, meta, key], i) => {
    const ry = y0 + 136 + i * 74;
    push(r(rx + 20, ry, 508, 62, C.bgLight, 10));
    push(t(rx + 36, ry + 36, num, 14, 900, C.orange));
    push(t(rx + 68, ry + 26, title, 13, 700, C.slate900));
    push(t(rx + 68, ry + 46, meta, 11, 400, C.slate500));
    push(badge(rx + 364, ry + 20, key, C.warningSoft, C.gold, 56));
    push(badge(rx + 428, ry + 20, 'PDF Chords', C.slate200, C.slate700, 84));
  });

  push(r(rx + 20, y0 + 454, 508, 120, C.white, 12, C.blue, 1.5));
  push(t(rx + 36, y0 + 482, 'Rehearsal Notes (Synced to Client PWA)', 12, 700, C.blueDark));
  push(t(rx + 36, y0 + 508, 'Acoustic starts solo on Verse 1 of Goodness of God.', 12, 400, C.slate600));
  push(t(rx + 36, y0 + 530, 'Transition smoothly from Way Maker into Path of Grace (Key G).', 12, 400, C.slate600));
});

// Studio 03 — Browser QR Check-In Scanner
const st03 = studioShell('Scanner', 'USHER / ADMIN', ({ r, t, badge, input, grad, push }, x0, y0, w) => {
  push(t(x0, y0 + 24, 'Browser QR Check-In Scanner', 24, 900, C.slate900));
  push(t(x0, y0 + 46, 'Sunday Celebration Service — Dec 6, 2026 • Runs directly in Chrome/Safari (no native app)', 13, 400, C.slate500));
  push(badge(x0 + w - 134, y0 + 16, '● CAMERA ACTIVE', C.successSoft, C.success, 134));

  // Camera Viewfinder
  push(r(x0, y0 + 74, 580, 690, grad('#0F1014', '#1C1D24', true), 16));
  push(badge(x0 + 180, y0 + 108, 'SCANNING MEMBER PWA QR PASS', C.orange, C.white, 220));
  push(r(x0 + 150, y0 + 166, 280, 280, '#181920', 20, C.orange, 3));
  push(r(x0 + 180, y0 + 306, 220, 3, C.orange, 2));
  push(t(x0 + 290, y0 + 336, 'Align QR code inside frame', 12, 600, C.slate300, 'middle'));

  push(r(x0 + 40, y0 + 488, 500, 44, C.success, 10));
  push(t(x0 + 290, y0 + 515, '✓ Checked In: Jonathan Chong (BLK-2026-0849) • 9:48 AM', 13, 700, C.white, 'middle'));
  push(input(x0 + 40, y0 + 558, 500, 44, 'Manual fallback: type member name or code...', true, 'Check In ↵'));

  // Live Attendance
  const rx = x0 + 604;
  push(r(rx, y0 + 74, 516, 690, C.white, 14, C.slate200));
  push(t(rx + 24, y0 + 110, 'Live Attendance', 16, 700, C.slate900));
  push(t(rx + 24, y0 + 158, '84 / 120', 36, 900, C.orange));
  push(badge(rx + 372, y0 + 134, '70% Checked In', C.orangeSoft, C.orange, 120));
  push(r(rx + 24, y0 + 178, 468, 10, C.slate200, 5));
  push(r(rx + 24, y0 + 178, 328, 10, C.orange, 5));

  push(t(rx + 24, y0 + 224, 'Recent Check-Ins', 14, 700, C.slate900));
  const checkins = [
    ['Jonathan Chong', '9:48 AM', 'QR Pass'],
    ['Rachel Lim', '9:45 AM', 'QR Pass'],
    ['Grace Tan', '9:42 AM', 'QR Pass'],
    ['Marcus Lee', '9:39 AM', 'Manual'],
    ['Sarah Koh', '9:35 AM', 'QR Pass'],
    ['David Yap', '9:31 AM', 'QR Pass'],
  ];
  checkins.forEach(([name, tm, method], i) => {
    const ry = y0 + 246 + i * 62;
    push(r(rx + 24, ry, 468, 50, C.bgLight, 8));
    push(t(rx + 40, ry + 30, '✓ ' + name, 13, 600, C.slate900));
    push(badge(rx + 340, ry + 14, method, C.blueSoft, C.blueDark, 72));
    push(t(rx + 476, ry + 30, tm, 11, 400, C.slate500, 'end'));
  });
});

// Studio 04 — Teaching, News & Album CMS
const st04 = studioShell('CMS', 'EDITOR / ADMIN', ({ r, t, badge, btn, input, push }, x0, y0, w) => {
  push(t(x0, y0 + 24, 'Teaching, News & Photo Album CMS', 24, 900, C.slate900));
  push(t(x0, y0 + 46, 'Publish YouTube sermons, Google Drive study PDFs, church news, and Drive photo albums.', 13, 400, C.slate500));
  push(btn(x0 + w - 134, y0 + 6, 134, 38, '+ New Content', C.orange, C.white));

  push(btn(x0, y0 + 70, 186, 34, 'Teaching & Sermons (14)', C.charcoal, C.white));
  push(btn(x0 + 196, y0 + 70, 150, 34, 'News & Notices (8)', C.white, C.slate900, C.slate200));
  push(btn(x0 + 356, y0 + 70, 186, 34, 'Google Drive Albums (12)', C.white, C.slate900, C.slate200));

  // Published List
  push(r(x0, y0 + 122, 548, 640, C.white, 14, C.slate200));
  push(t(x0 + 20, y0 + 156, 'Recent Teachings & Resources', 15, 700, C.slate900));
  const items = [
    ['Walking in Unshakeable Hope', 'Dec 6, 2026 • Ps. Daniel Tan', 'YouTube + PDF + Setlist'],
    ['Living With Generous Hearts', 'Nov 29, 2026 • Ps. Daniel Tan', 'YouTube + PDF'],
    ['The Power of Praying Together', 'Nov 22, 2026 • Elder Mark Lim', 'YouTube + PDF + Setlist'],
    ['Anchored in Grace (恩典中扎根)', 'Nov 15, 2026 • Ps. Daniel Tan', 'YouTube + PDF'],
  ];
  items.forEach(([title, meta, tags], i) => {
    const ry = y0 + 180 + i * 108;
    push(r(x0 + 20, ry, 508, 94, C.bgLight, 10));
    push(t(x0 + 36, ry + 28, title, 14, 700, C.slate900));
    push(badge(x0 + 436, ry + 14, 'Published', C.successSoft, C.success, 76));
    push(t(x0 + 36, ry + 50, meta, 11, 400, C.slate500));
    push(badge(x0 + 36, ry + 62, tags, C.purpleSoft, C.purple, 168));
  });

  // Editor
  const rx = x0 + 572;
  push(r(rx, y0 + 122, 548, 640, C.white, 14, C.orange, 1.5));
  push(t(rx + 24, y0 + 156, 'Edit / Publish Teaching', 16, 700, C.slate900));
  push(t(rx + 24, y0 + 188, 'Title (English & 中文)', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 198, 500, 40, 'Walking in Unshakeable Hope 走在不动摇的盼望中'));
  push(t(rx + 24, y0 + 260, 'YouTube Video URL', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 270, 500, 40, 'https://youtu.be/powerstation-dec06'));
  push(t(rx + 24, y0 + 332, 'Google Drive Study Guide PDF URL', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 342, 500, 40, 'https://drive.google.com/file/d/study-romans8-pdf'));
  push(t(rx + 24, y0 + 404, 'Linked Worship Setlist', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 414, 500, 40, 'Sunday Celebration — Dec 6 (4 songs)', false, '▾'));
  push(t(rx + 24, y0 + 476, 'Sermon Key Notes', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 486, 500, 92, '1. Hope is anchored in God’s promise (Rom 8:28)...'));
  push(btn(rx + 236, y0 + 604, 110, 40, 'Save Draft', C.white, C.slate900, C.slate200));
  push(btn(rx + 356, y0 + 604, 168, 40, 'Publish to Client PWA', C.orange, C.white));
});

// Studio 05 — Next-Step CRM & Web Push Composer
const st05 = studioShell('CRM', 'PASTOR / ADMIN', ({ r, t, badge, btn, input, push }, x0, y0, w) => {
  push(t(x0, y0 + 24, 'Next-Step CRM & Web Push Composer', 24, 900, C.slate900));
  push(t(x0, y0 + 46, 'Follow up on Salvation & Connect cards and send instant PWA Web Push notifications.', 13, 400, C.slate500));
  push(badge(x0 + w - 186, y0 + 16, '286 PWA Push Subscribers', C.orangeSoft, C.orange, 186));

  // Left: CRM Pipeline
  push(r(x0, y0 + 74, 548, 690, C.white, 14, C.slate200));
  push(t(x0 + 20, y0 + 108, 'Salvation & Connect Cards', 16, 700, C.slate900));
  push(badge(x0 + 462, y0 + 92, '5 New', C.orange, C.white, 66));

  const leads = [
    ['Kevin Tan', 'Salvation Decision • Dec 4 • Assigned: Ps. Daniel', 'New', C.orangeSoft, C.orange],
    ['Mei Ling', 'Join Cell Group • Dec 3 • Assigned: Rachel Lim', 'Contacted', C.blueSoft, C.blueDark],
    ['Aaron Goh', 'Prayer Request • Dec 2 • Unassigned', 'New', C.orangeSoft, C.orange],
    ['Chloe Lim', 'Salvation Decision • Nov 29 • Balakong Youth Cell', 'Connected', C.successSoft, C.success],
  ];
  leads.forEach(([name, meta, st, bg, fg], i) => {
    const ry = y0 + 138 + i * 96;
    push(r(x0 + 20, ry, 508, 82, C.bgLight, 10));
    push(t(x0 + 36, ry + 30, name, 14, 700, C.slate900));
    push(badge(x0 + 426, ry + 16, st, bg, fg, 86));
    push(t(x0 + 36, ry + 56, meta, 11, 400, C.slate500));
  });

  // Right: Web Push Composer
  const rx = x0 + 572;
  push(r(rx, y0 + 74, 548, 690, C.white, 14, C.charcoal, 1.5));
  push(t(rx + 24, y0 + 108, 'PWA Web Push Composer', 16, 700, C.slate900));
  push(t(rx + 24, y0 + 142, 'Target Audience', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 152, 500, 40, 'All PWA Subscribers (286 devices)', false, '▾'));
  push(t(rx + 24, y0 + 214, 'Notification Title', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 224, 500, 40, 'Christmas Eve Candlelight RSVP Open! 🎄'));
  push(t(rx + 24, y0 + 286, 'Message Body', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 296, 500, 68, 'Tap to grab your 1-tap QR Check-In Pass for Dec 24 at 7:30 PM.'));
  push(t(rx + 24, y0 + 386, 'Deep Link Route', 11, 600, C.slate600));
  push(input(rx + 24, y0 + 396, 500, 40, '/events/christmas-eve-2026'));

  // Live Preview
  push(r(rx + 24, y0 + 462, 500, 96, C.charcoal, 12));
  push(t(rx + 42, y0 + 488, 'POWER STATION 活力站 • NOW', 10, 700, C.goldLight));
  push(t(rx + 42, y0 + 512, 'Christmas Eve Candlelight RSVP Open! 🎄', 13, 700, C.white));
  push(t(rx + 42, y0 + 536, 'Tap to grab your 1-tap QR Check-In Pass for Dec 24 at 7:30 PM.', 11, 400, C.slate300));

  push(btn(rx + 248, y0 + 584, 130, 40, 'Send Test to Me', C.white, C.slate900, C.slate200));
  push(btn(rx + 388, y0 + 584, 136, 40, 'Send Push Now', C.orange, C.white));
});

// ---------------------------------------------------------------------------
// Auth Screens — Client PWA (390x844) & Admin Studio (1440x900)
// ---------------------------------------------------------------------------
function pwaAuthShell(backLabel, drawBody) {
  return makeSvg(390, 844, C.bgLight, (ctx) => {
    const { r, t, badge, push } = ctx;
    push(`<g id="PWAAuthHeader">`);
    push(r(0, 0, 390, 86, C.white, 0, C.slate200));
    push(t(18, 22, '9:41', 11, 700, C.slate900));
    push(t(372, 22, 'PWA • powerstation.my', 10, 500, C.slate400, 'end'));
    push(t(18, 62, backLabel, 12, 600, C.slate600));
    push(badge(306, 46, 'EN / 中文', C.slate100, C.slate700, 66));
    push(`</g>`);
    push(`<g id="AuthBody">`);
    drawBody(ctx);
    push(`</g>`);
    push(t(195, 818, 'Power Station 活力站 • LCMS Balakong', 11, 400, C.slate400, 'middle'));
  });
}

const pwa06 = pwaAuthShell('← Home', ({ r, t, btn, input, grad, push }) => {
  // Brand hero
  push(r(20, 106, 350, 152, grad('#18181B', '#3B1808'), 18));
  push(r(40, 126, 34, 34, grad(C.orange, C.goldLight), 10));
  push(t(57, 148, '活', 16, 900, C.black, 'middle'));
  push(t(84, 140, 'Power Station 活力站', 15, 900, C.white));
  push(t(84, 156, 'LCMS Balakong • Member Portal', 11, 400, C.slate400));
  push(t(40, 196, 'Welcome Back 欢迎回来', 21, 900, C.white));
  push(t(40, 218, 'Sign in to RSVP for services, open your QR', 12, 400, C.slate300));
  push(t(40, 236, 'Check-In Pass, and view worship schedules.', 12, 400, C.slate300));

  // Form card
  push(r(20, 276, 350, 444, C.white, 16, C.slate200));
  push(r(40, 296, 310, 38, C.slate100, 10));
  push(btn(44, 300, 150, 30, 'Log In 登录', C.charcoal, C.white));
  push(t(272, 319, 'Sign Up 注册', 11, 600, C.slate500, 'middle'));

  push(t(40, 362, 'Email Address 邮箱', 11, 600, C.slate700));
  push(input(40, 372, 310, 42, 'member@powerstation.my'));

  push(t(40, 442, 'Password 密码', 11, 600, C.slate700));
  push(input(40, 452, 310, 42, '••••••••••••', false, 'Show'));

  push(t(350, 518, 'Forgot password? 忘记密码？', 11, 600, C.orange, 'end'));
  push(btn(40, 536, 310, 44, 'Sign In 登录', C.orange, C.white));

  push(r(40, 598, 310, 46, C.orangeSoft, 10));
  push(t(54, 617, 'New sign-ups are reviewed by church leaders', 10, 600, C.orange));
  push(t(54, 633, 'before account activation.', 10, 400, C.orange));

  push(t(195, 690, 'Continue as Guest to view events →', 12, 600, C.slate600, 'middle'));
});

const pwa07 = pwaAuthShell('← Back to Login', ({ r, t, btn, input, push }) => {
  push(r(20, 114, 52, 52, C.orangeSoft, 16));
  push(t(46, 148, '🔑', 22, 400, C.orange, 'middle'));
  push(t(20, 200, 'Reset Password 重置密码', 24, 900, C.slate900));
  push(t(20, 226, 'Enter the email linked to your Power Station', 13, 400, C.slate500));
  push(t(20, 246, 'account and we will send a secure reset link.', 13, 400, C.slate500));

  push(r(20, 272, 350, 286, C.white, 16, C.slate200));
  push(t(40, 304, 'Email Address 邮箱', 11, 600, C.slate700));
  push(input(40, 314, 310, 42, 'member@powerstation.my'));
  push(btn(40, 374, 310, 44, 'Send Reset Link 发送重置链接', C.orange, C.white));

  push(r(40, 438, 310, 96, C.successSoft, 10, C.success));
  push(t(54, 462, '✓ Reset link sent!', 12, 700, C.success));
  push(t(54, 484, 'Check your inbox (and spam folder) for a', 11, 400, C.slate700));
  push(t(54, 502, 'password recovery link from Power Station.', 11, 400, C.slate700));

  push(t(195, 600, '← Back to Sign In 返回登录', 12, 700, C.orange, 'middle'));
});

function studioAuthSvg(leftTitle, leftLine1, leftLine2, drawRight) {
  return makeSvg(1440, 900, '#111114', (ctx) => {
    const { r, t, badge, grad, push } = ctx;
    push(r(0, 0, 1440, 900, grad('#111114', '#1F1814')));
    push(`<g id="StudioAuthSplitCard">`);
    push(r(220, 140, 1000, 620, C.white, 20));
    push(r(220, 140, 460, 620, grad('#1A1A1A', '#2E160B', true), 20));
    push(r(660, 140, 20, 620, '#241812'));

    // Left panel
    push(r(264, 184, 36, 36, grad(C.orange, C.goldLight), 10));
    push(t(282, 208, '活', 17, 900, C.black, 'middle'));
    push(t(312, 199, 'POWER STATION 活力站', 15, 900, C.white));
    push(t(312, 215, 'LCMS Balakong', 11, 400, C.slate400));

    push(badge(264, 246, 'ADMIN STUDIO (/studio)', C.orange, C.white, 152));
    push(t(264, 312, leftTitle, 32, 900, C.white));
    push(t(264, 344, leftLine1, 13, 400, C.slate300));
    push(t(264, 364, leftLine2, 13, 400, C.slate300));

    const bullets = [
      '• Role-gated Approvals & Member Directory',
      '• Worship Band Roster & Rehearsal Planner',
      '• Browser QR Check-In Scanner & Live Counter',
      '• Teaching/News/Album CMS & Web Push',
    ];
    bullets.forEach((b, i) => push(t(264, 418 + i * 26, b, 12, 400, C.slate400)));

    push(r(264, 676, 372, 40, '#26262A', 8));
    push(t(280, 701, '↗ Open Client PWA (/*)', 12, 600, C.white));

    // Right panel (x=728, w=444)
    drawRight(ctx, 728, 188, 444);
    push(`</g>`);
  });
}

const st06 = studioAuthSvg(
  'Church Admin Studio',
  'Sign in with your authorized leader account to manage',
  'Sunday operations, worship rosters, and community outreach.',
  ({ r, t, badge, btn, input, push }, x, y, w) => {
    push(badge(x, y, 'ROLE-GATED ACCESS', C.orangeSoft, C.orange, 132));
    push(badge(x + w - 96, y, 'EN / 简体中文', C.slate100, C.slate700, 96));

    push(t(x, y + 66, 'Studio Sign In 后台登录', 26, 900, C.slate900));
    push(t(x, y + 92, 'Authorized admins, editors, worship leaders & ushers only.', 13, 400, C.slate500));

    push(t(x, y + 142, 'Leader Email Address', 12, 600, C.slate700));
    push(input(x, y + 152, w, 44, 'pastor@powerstation.my'));

    push(t(x, y + 226, 'Password', 12, 600, C.slate700));
    push(input(x, y + 236, w, 44, '••••••••••••', false, 'Show'));

    push(t(x + w, y + 306, 'Forgot password? 忘记密码？', 12, 600, C.orange, 'end'));
    push(btn(x, y + 328, w, 46, 'Sign In to Studio', C.orange, C.white));

    push(r(x, y + 402, w, 56, C.bgLight, 10, C.slate200));
    push(t(x + 14, y + 425, 'Need Studio access? Ask a Senior Admin to assign', 11, 400, C.slate500));
    push(t(x + 14, y + 443, 'your role under /studio/overview.', 11, 400, C.slate500));
  }
);

const st07 = studioAuthSvg(
  'Account Recovery 找回密码',
  'Enter your registered leader email and we will send',
  'a secure one-time recovery link powered by Supabase Auth.',
  ({ r, t, badge, btn, input, push }, x, y, w) => {
    push(t(x, y + 16, '← Back to Studio Sign In', 12, 700, C.orange));
    push(badge(x + w - 96, y, 'EN / 简体中文', C.slate100, C.slate700, 96));

    push(t(x, y + 72, 'Reset Studio Password', 26, 900, C.slate900));
    push(t(x, y + 98, 'We will email a password reset link that redirects', 13, 400, C.slate500));
    push(t(x, y + 118, 'you back to /reset-password.', 13, 400, C.slate500));

    push(t(x, y + 168, 'Registered Leader Email', 12, 600, C.slate700));
    push(input(x, y + 178, w, 44, 'pastor@powerstation.my'));

    push(btn(x, y + 244, w, 46, 'Send Recovery Link 发送重置链接', C.orange, C.white));

    push(r(x, y + 314, w, 86, C.successSoft, 10, C.success));
    push(t(x + 16, y + 340, '✓ Recovery email dispatched', 12, 700, C.success));
    push(t(x + 16, y + 362, 'Check pastor@powerstation.my for your reset link.', 11, 400, C.slate700));
    push(t(x + 16, y + 380, 'Link expires in 60 minutes.', 11, 400, C.slate700));

    push(t(x, y + 438, 'Still locked out? Contact an Admin to verify your account status.', 11, 400, C.slate400));
  }
);

const pwa08 = pwaAuthShell('← Home', ({ r, t, btn, input, grad, push }) => {
  // Compact hero
  push(r(20, 102, 350, 134, grad('#18181B', '#3B1808'), 18));
  push(r(40, 118, 32, 32, grad(C.orange, C.goldLight), 10));
  push(t(56, 139, '活', 15, 900, C.black, 'middle'));
  push(t(82, 132, 'Power Station 活力站', 14, 900, C.white));
  push(t(82, 147, 'LCMS Balakong • Join Community', 10, 400, C.slate400));
  push(t(40, 184, 'Create Account 加入我们', 20, 900, C.white));
  push(t(40, 206, 'Register once for 1-tap Sunday RSVPs, QR Pass,', 11, 400, C.slate300));
  push(t(40, 222, 'and worship rosters.', 11, 400, C.slate300));

  // Sign Up card
  push(r(20, 250, 350, 502, C.white, 16, C.slate200));
  push(r(40, 268, 310, 36, C.slate100, 10));
  push(t(118, 290, 'Log In 登录', 11, 600, C.slate500, 'middle'));
  push(btn(196, 271, 150, 30, 'Sign Up 注册', C.charcoal, C.white));

  push(t(40, 330, 'Full Name / Username 用户名', 11, 600, C.slate700));
  push(input(40, 340, 310, 40, 'e.g. Emily Tan'));

  push(t(40, 404, 'Email Address 邮箱', 11, 600, C.slate700));
  push(t(350, 404, '✓ Available', 10, 700, C.success, 'end'));
  push(input(40, 414, 310, 40, 'emily.tan@gmail.com'));

  push(t(40, 478, 'Password 密码', 11, 600, C.slate700));
  push(input(40, 488, 310, 40, 'Min. 8 characters', false, 'Show'));

  push(btn(40, 548, 310, 44, 'Create Account 创建账号', C.orange, C.white));

  push(r(40, 610, 310, 46, C.warningSoft, 10));
  push(t(54, 629, 'Accounts require quick leader approval before', 10, 600, C.gold));
  push(t(54, 645, 'first sign-in.', 10, 400, C.gold));

  push(t(195, 718, 'Already have an account? Log in →', 12, 600, C.orange, 'middle'));
});

const st08 = studioAuthSvg(
  'Request Leader Access',
  'Create a Power Station account and request ministry',
  'permissions for Worship, QR Check-In, or Content CMS.',
  ({ r, t, badge, btn, input, push }, x, y, w) => {
    push(t(x, y + 16, '← Back to Studio Sign In', 12, 700, C.orange));
    push(badge(x + w - 96, y, 'EN / 简体中文', C.slate100, C.slate700, 96));

    push(t(x, y + 62, 'Leader Sign Up 同工注册', 24, 900, C.slate900));
    push(t(x, y + 86, 'New accounts start pending until a Senior Admin approves your role.', 12, 400, C.slate500));

    push(t(x, y + 126, 'Full Name / Username', 12, 600, C.slate700));
    push(input(x, y + 136, w, 42, 'e.g. Joshua Lim'));

    push(t(x, y + 202, 'Leader Email Address', 12, 600, C.slate700));
    push(t(x + w, y + 202, '✓ Email available', 11, 700, C.success, 'end'));
    push(input(x, y + 212, w, 42, 'joshua.lim@powerstation.my'));

    push(t(x, y + 278, 'Password', 12, 600, C.slate700));
    push(input(x, y + 288, 214, 42, '••••••••••••', false, 'Show'));

    push(t(x + 230, y + 278, 'Requested Role', 12, 600, C.slate700));
    push(input(x + 230, y + 288, 214, 42, 'Worship Leader', false, '▾'));

    push(btn(x, y + 354, w, 46, 'Request Studio Account 申请账号', C.orange, C.white));

    push(r(x, y + 418, w, 66, C.warningSoft, 10, C.gold));
    push(t(x + 14, y + 442, 'Pending Approval: An Admin will review your request', 11, 700, C.gold));
    push(t(x + 14, y + 462, 'under /studio/overview and email you once activated.', 11, 400, C.gold));
  }
);

const screens = [
  ['00-design-system.svg', '00 — Design System & Two-Mode Architecture', s00, 'desktop'],
  ['01a-pwa-home.svg', 'Client PWA 01 — Home (390×844)', pwa01, 'mobile'],
  ['01b-pwa-events-qr.svg', 'Client PWA 02 — Events & QR Pass (390×844)', pwa02, 'mobile'],
  ['01c-pwa-teaching.svg', 'Client PWA 03 — Teaching & Chords (390×844)', pwa03, 'mobile'],
  ['01d-pwa-gallery.svg', 'Client PWA 04 — Drive Gallery (390×844)', pwa04, 'mobile'],
  ['01e-pwa-connect-salvation.svg', 'Client PWA 05 — Connect & Salvation (390×844)', pwa05, 'mobile'],
  ['01f-pwa-login.svg', 'Client PWA 06 — Login (390×844)', pwa06, 'mobile'],
  ['01g-pwa-forgot-password.svg', 'Client PWA 07 — Forgot Password (390×844)', pwa07, 'mobile'],
  ['01h-pwa-signup.svg', 'Client PWA 08 — Sign Up (390×844)', pwa08, 'mobile'],
  ['02a-studio-overview-approvals.svg', 'Admin Studio 01 — Overview & Approvals (1440×900)', st01, 'desktop'],
  ['02b-studio-worship-planner.svg', 'Admin Studio 02 — Worship & Rehearsal Planner (1440×900)', st02, 'desktop'],
  ['02c-studio-qr-scanner.svg', 'Admin Studio 03 — Browser QR Check-In Scanner (1440×900)', st03, 'desktop'],
  ['02d-studio-content-cms.svg', 'Admin Studio 04 — Teaching, News & Album CMS (1440×900)', st04, 'desktop'],
  ['02e-studio-crm-push.svg', 'Admin Studio 05 — Next-Step CRM & Web Push (1440×900)', st05, 'desktop'],
  ['02f-studio-login.svg', 'Admin Studio 06 — Login (1440×900)', st06, 'desktop'],
  ['02g-studio-forgot-password.svg', 'Admin Studio 07 — Forgot Password (1440×900)', st07, 'desktop'],
  ['02h-studio-signup.svg', 'Admin Studio 08 — Leader Sign Up (1440×900)', st08, 'desktop'],
];

for (const [filename, _title, svg] of screens) {
  fs.writeFileSync(path.join(SVG_DIR, filename), svg, 'utf8');
}

const mobileScreens = screens.filter((s) => s[3] === 'mobile');
const desktopScreens = screens.filter((s) => s[3] === 'desktop');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Power Station (活力站) — Client PWA + Admin Studio UI</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 40px; background: #121215; color: #f4f4f5; font-family: Inter, -apple-system, sans-serif; }
    header { max-width: 1440px; margin: 0 auto 36px; border-bottom: 1px solid #27272a; padding-bottom: 20px; }
    h1 { margin: 0; font-size: 26px; font-weight: 900; }
    .hint { color: #a1a1aa; font-size: 13px; margin-top: 6px; }
    .section-title { max-width: 1440px; margin: 40px auto 18px; font-size: 14px; font-weight: 800; color: #FE5708; letter-spacing: 0.08em; text-transform: uppercase; }
    .mobile-row { max-width: 1440px; margin: 0 auto 48px; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 24px; }
    .card-label { font-size: 12px; font-weight: 700; color: #d4d4d8; margin-bottom: 10px; }
    .frame-wrap { border-radius: 16px; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,0.45); border: 1px solid #27272a; background: #0a0a0a; }
    .frame-wrap svg { display: block; width: 100%; height: auto; }
    .desktop-screen { max-width: 1440px; margin: 0 auto 48px; }
  </style>
</head>
<body>
  <header>
    <h1>Power Station (活力站) — Two-Mode Web & PWA UI</h1>
    <div class="hint">11 Screens • Mode 1: Client PWA (/*, 390×844) + Mode 2: Church Admin Studio (/studio/*, 1440×900) • Drag any SVG from <code>figma-export/svg/</code> straight onto figma.com</div>
  </header>

  <div class="section-title">Mode 1 — Client Mode PWA (/* • 390×844)</div>
  <div class="mobile-row">
    ${mobileScreens
      .map(
        ([file, title, svg]) =>
          `<div id="${file.replace('.svg', '')}"><div class="card-label">${esc(title)}</div><div class="frame-wrap">${svg}</div></div>`
      )
      .join('\n')}
  </div>

  <div class="section-title">Design System & Mode 2 — Church Admin Studio (/studio/* • 1440×900)</div>
  ${desktopScreens
    .map(
      ([file, title, svg]) =>
        `<section class="desktop-screen" id="${file.replace('.svg', '')}"><div class="card-label">${esc(title)}</div><div class="frame-wrap">${svg}</div></section>`
    )
    .join('\n')}
</body>
</html>`;

fs.writeFileSync(path.join(OUT_DIR, 'power-station-ui.html'), html, 'utf8');
console.log(`Generated ${screens.length} SVG files + power-station-ui.html`);

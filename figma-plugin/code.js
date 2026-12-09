// Power Station (活力站) — Figma UI Generator Plugin
// Pure Web & PWA: Client Mode (/*, 390x844) + Church Admin Studio (/studio/*, 1440x900)

figma.showUI(__html__, { width: 350, height: 610, themeColors: false });

const COLORS = {
  orange: '#FE5708',
  orangeSoft: '#FFF1EB',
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
  dangerSoft: '#FFE8EA',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warningSoft: '#FEF3C7',
  purple: '#7C3AED',
  purpleSoft: '#F3E8FF',
};

const FONTS = {
  regular: { family: 'Inter', style: 'Regular' },
  medium: { family: 'Inter', style: 'Medium' },
  semibold: { family: 'Inter', style: 'Semi Bold' },
  bold: { family: 'Inter', style: 'Bold' },
  black: { family: 'Inter', style: 'Black' },
};

async function loadFonts() {
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  const list = [
    ['regular', { family: 'Inter', style: 'Regular' }],
    ['medium', { family: 'Inter', style: 'Medium' }],
    ['semibold', { family: 'Inter', style: 'Semi Bold' }],
    ['bold', { family: 'Inter', style: 'Bold' }],
    ['black', { family: 'Inter', style: 'Black' }],
  ];
  for (const [key, font] of list) {
    try {
      await figma.loadFontAsync(font);
      FONTS[key] = font;
    } catch (_e) {
      FONTS[key] = { family: 'Inter', style: 'Regular' };
    }
  }
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

function solid(hex, opacity = 1) {
  return [{ type: 'SOLID', color: hexToRgb(hex), opacity }];
}

function linearGrad(hex1, hex2, vertical = false) {
  return [{
    type: 'GRADIENT_LINEAR',
    gradientTransform: vertical ? [[0, 1, 0], [-1, 0, 1]] : [[1, 0, 0], [0, 1, 0]],
    gradientStops: [
      { position: 0, color: Object.assign({}, hexToRgb(hex1), { a: 1 }) },
      { position: 1, color: Object.assign({}, hexToRgb(hex2), { a: 1 }) },
    ],
  }];
}

function dropShadow(y = 4, blur = 16, opacity = 0.07) {
  return [{
    type: 'DROP_SHADOW',
    color: { r: 0, g: 0, b: 0, a: opacity },
    offset: { x: 0, y },
    radius: blur,
    spread: 0,
    visible: true,
    blendMode: 'NORMAL',
  }];
}

function makeFrame(name, opts = {}) {
  const f = figma.createFrame();
  f.name = name;
  f.fills = opts.fills !== undefined ? opts.fills : [];
  if (opts.layout) {
    f.layoutMode = opts.layout;
    f.primaryAxisSizingMode = opts.primarySizing || 'AUTO';
    f.counterAxisSizingMode = opts.counterSizing || 'AUTO';
    if (opts.gap !== undefined) f.itemSpacing = opts.gap;
    if (opts.pad !== undefined) {
      f.paddingTop = f.paddingBottom = f.paddingLeft = f.paddingRight = opts.pad;
    }
    if (opts.padX !== undefined) { f.paddingLeft = f.paddingRight = opts.padX; }
    if (opts.padY !== undefined) { f.paddingTop = f.paddingBottom = opts.padY; }
    if (opts.padTop !== undefined) f.paddingTop = opts.padTop;
    if (opts.padBottom !== undefined) f.paddingBottom = opts.padBottom;
    if (opts.padLeft !== undefined) f.paddingLeft = opts.padLeft;
    if (opts.padRight !== undefined) f.paddingRight = opts.padRight;
    if (opts.align) f.counterAxisAlignItems = opts.align;
    if (opts.justify) f.primaryAxisAlignItems = opts.justify;
    if (opts.wrap) f.layoutWrap = 'WRAP';
  }
  if (opts.w !== undefined && opts.h !== undefined) f.resize(opts.w, opts.h);
  else if (opts.w !== undefined) f.resize(opts.w, f.height);
  else if (opts.h !== undefined) f.resize(f.width, opts.h);
  if (opts.radius !== undefined) f.cornerRadius = opts.radius;
  if (opts.stroke) {
    f.strokes = solid(opts.stroke, opts.strokeOpacity !== undefined ? opts.strokeOpacity : 1);
    f.strokeWeight = opts.strokeWeight || 1;
  }
  if (opts.effects) f.effects = opts.effects;
  if (opts.clips !== undefined) f.clipsContent = opts.clips;
  return f;
}

const vFrame = (name, opts = {}) => makeFrame(name, Object.assign({ layout: 'VERTICAL' }, opts));
const hFrame = (name, opts = {}) => makeFrame(name, Object.assign({ layout: 'HORIZONTAL' }, opts));

function place(parent, child, opts = {}) {
  parent.appendChild(child);
  if (opts.fillW) child.layoutSizingHorizontal = 'FILL';
  if (opts.fillH) child.layoutSizingVertical = 'FILL';
  return child;
}

function txt(content, opts = {}) {
  const t = figma.createText();
  t.fontName = FONTS[opts.weight || 'regular'] || FONTS.regular;
  t.fontSize = opts.size || 13;
  t.characters = String(content);
  t.fills = solid(opts.color || COLORS.slate900, opts.opacity !== undefined ? opts.opacity : 1);
  if (opts.align) t.textAlignHorizontal = opts.align;
  if (opts.lineHeight) t.lineHeight = { value: opts.lineHeight, unit: 'PIXELS' };
  if (opts.letterSpacing) t.letterSpacing = { value: opts.letterSpacing, unit: 'PERCENT' };
  if (opts.width) {
    t.resize(opts.width, t.height);
    t.textAutoResize = 'HEIGHT';
  }
  return t;
}

function rect(name, w, h, fills, radius = 0) {
  const r = figma.createRectangle();
  r.name = name;
  r.resize(w, h);
  r.fills = fills;
  if (radius) r.cornerRadius = radius;
  return r;
}

function circle(name, size, fills) {
  const e = figma.createEllipse();
  e.name = name;
  e.resize(size, size);
  e.fills = fills;
  return e;
}

function badge(label, bgHex, textHex) {
  const b = hFrame('Badge / ' + label, { fills: solid(bgHex), radius: 999, padX: 9, padY: 4, align: 'CENTER' });
  place(b, txt(label, { size: 10, weight: 'bold', color: textHex }));
  return b;
}

function btn(label, variant = 'orange', compact = false) {
  const map = {
    orange: { fills: solid(COLORS.orange), color: COLORS.white },
    primary: { fills: solid(COLORS.charcoal), color: COLORS.white },
    blue: { fills: solid(COLORS.blue), color: COLORS.white },
    green: { fills: solid(COLORS.success), color: COLORS.white },
    gold: { fills: linearGrad(COLORS.gold, COLORS.goldLight), color: COLORS.black },
    secondary: { fills: solid(COLORS.white), color: COLORS.slate900, stroke: COLORS.slate200 },
    dangerSoft: { fills: solid(COLORS.dangerSoft), color: COLORS.danger },
  };
  const s = map[variant] || map.orange;
  const f = hFrame('Button / ' + label, {
    fills: s.fills,
    stroke: s.stroke,
    radius: variant === 'gold' ? 999 : 8,
    padX: compact ? 12 : 16,
    padY: compact ? 7 : 10,
    align: 'CENTER',
    justify: 'CENTER',
  });
  place(f, txt(label, { size: compact ? 11 : 12, weight: 'bold', color: s.color }));
  return f;
}

function inputBox(placeholder, opts = {}) {
  const dark = !!opts.dark;
  const f = hFrame('Input', {
    fills: solid(dark ? '#18181B' : COLORS.white),
    stroke: dark ? '#3F3F46' : COLORS.slate300,
    radius: 8,
    padX: 12,
    padY: opts.tall ? 14 : 9,
    align: 'CENTER',
    justify: 'SPACE_BETWEEN',
  });
  place(f, txt(placeholder, { size: 12, color: dark ? COLORS.slate400 : COLORS.slate500 }));
  if (opts.trailing) place(f, txt(opts.trailing, { size: 11, color: COLORS.slate400 }));
  return f;
}

function card(opts = {}) {
  return vFrame(opts.name || 'Card', {
    fills: opts.fills || solid(opts.dark ? '#141416' : COLORS.white),
    stroke: opts.stroke || (opts.dark ? '#27272A' : COLORS.slate200),
    radius: opts.radius !== undefined ? opts.radius : 14,
    effects: opts.dark ? [] : dropShadow(4, 14, 0.06),
    pad: opts.pad !== undefined ? opts.pad : 16,
    gap: opts.gap !== undefined ? opts.gap : 10,
    clips: true,
  });
}

// ---------------------------------------------------------------------------
// Local Figma Styles
// ---------------------------------------------------------------------------
async function registerStyles() {
  const existingP = new Set((await figma.getLocalPaintStylesAsync()).map(s => s.name));
  const paints = [
    ['Brand/Power Orange', COLORS.orange],
    ['Brand/Salvation Gold', COLORS.gold],
    ['Brand/Gold Highlight', COLORS.goldLight],
    ['Brand/Action Blue', COLORS.blue],
    ['Neutral/Studio Charcoal', COLORS.charcoal],
    ['Neutral/Salvation Black', COLORS.black],
    ['Neutral/Surface Light', COLORS.bgLight],
    ['Neutral/Border', COLORS.slate200],
    ['Neutral/White', COLORS.white],
    ['Semantic/Success', COLORS.success],
    ['Semantic/Danger', COLORS.danger],
  ];
  for (const [name, hex] of paints) {
    if (existingP.has(name)) continue;
    const st = figma.createPaintStyle();
    st.name = name;
    st.paints = solid(hex);
  }

  const existingT = new Set((await figma.getLocalTextStylesAsync()).map(s => s.name));
  const texts = [
    ['Display/Hero', 32, 'black', 38],
    ['Heading/Studio H1', 24, 'black', 32],
    ['Heading/Mobile H1', 20, 'bold', 26],
    ['Heading/Card Title', 15, 'bold', 21],
    ['Body/Regular', 13, 'regular', 20],
    ['Caption/Label', 11, 'bold', 15],
  ];
  for (const [name, size, weight, lh] of texts) {
    if (existingT.has(name)) continue;
    const st = figma.createTextStyle();
    st.name = name;
    st.fontName = FONTS[weight] || FONTS.regular;
    st.fontSize = size;
    st.lineHeight = { value: lh, unit: 'PIXELS' };
  }
}

// ---------------------------------------------------------------------------
// 00 — Design System & Two-Mode Architecture
// ---------------------------------------------------------------------------
function buildDesignSystem() {
  const frame = vFrame('00 — Design System & Two-Mode Architecture', {
    w: 1440,
    fills: solid(COLORS.white),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
    pad: 48,
    gap: 36,
  });

  const hdr = vFrame('Header', { gap: 8 });
  place(hdr, badge('PURE WEB & PWA • NO NATIVE APP', COLORS.orange, COLORS.white));
  place(hdr, txt('Power Station (活力站) — Design System', { size: 34, weight: 'black' }));
  place(hdr, txt('Two-mode web architecture for LCMS Balakong: Mobile-first Client PWA (/*) + Role-gated Church Admin Studio (/studio/*).', {
    size: 14,
    color: COLORS.slate500,
  }));
  place(frame, hdr, { fillW: true });

  // Two-mode overview
  const modeRow = hFrame('Two-Mode Map', { gap: 20 });
  const m1 = card({ name: 'Mode 1 — Client PWA', pad: 24, gap: 10, stroke: COLORS.orange });
  place(m1, badge('CLIENT MODE (/*) • 390×844 PWA', COLORS.orangeSoft, COLORS.orange));
  place(m1, txt('Mobile-First Church Companion', { size: 18, weight: 'bold' }));
  place(m1, txt('5 Bottom Tabs: Home (Next Service, Worship RSVP, News) • Events (1-Tap RSVP + QR Pass) • Teaching (YouTube, Drive PDF, Notes, Chords) • Gallery (Drive Albums) • Connect (Next-Step / Salvation Card)', {
    size: 13,
    color: COLORS.slate600,
    width: 610,
    lineHeight: 20,
  }));
  place(modeRow, m1, { fillW: true });

  const m2 = card({ name: 'Mode 2 — Admin Studio', pad: 24, gap: 10, stroke: COLORS.charcoal });
  place(m2, badge('CHURCH ADMIN STUDIO (/studio/*) • 1440×900', COLORS.charcoal, COLORS.white));
  place(m2, txt('Role-Gated Ministry Operations Dashboard', { size: 18, weight: 'bold' }));
  place(m2, txt('5 Studio Views: Overview & Member Approvals • Worship & Rehearsal Planner • Browser QR Check-In Scanner • Teaching/News/Album CMS • Next-Step CRM & Web Push Composer', {
    size: 13,
    color: COLORS.slate600,
    width: 610,
    lineHeight: 20,
  }));
  place(modeRow, m2, { fillW: true });
  place(frame, modeRow, { fillW: true });

  // Color Swatches
  const swRow = hFrame('Color Tokens', { gap: 14, wrap: true });
  const swatches = [
    ['Power Orange', COLORS.orange],
    ['Salvation Gold', COLORS.gold],
    ['Gold Glow', COLORS.goldLight],
    ['Action Blue', COLORS.blue],
    ['Studio Charcoal', COLORS.charcoal],
    ['Salvation Black', COLORS.black],
    ['Surface Light', COLORS.bgLight],
    ['Success Green', COLORS.success],
    ['Danger Red', COLORS.danger],
    ['Drive Purple', COLORS.purple],
  ];
  for (const [name, hex] of swatches) {
    const s = card({ name: 'Swatch / ' + name, pad: 0, gap: 0, radius: 10 });
    s.resize(120, 108);
    place(s, rect('Color', 120, 62, solid(hex)), { fillW: true });
    const meta = vFrame('Meta', { padX: 10, padY: 8, gap: 2 });
    place(meta, txt(name, { size: 11, weight: 'bold' }));
    place(meta, txt(hex, { size: 10, color: COLORS.slate500 }));
    place(s, meta, { fillW: true });
    place(swRow, s);
  }
  place(frame, swRow, { fillW: true });

  // Buttons & Badges
  const compRow = hFrame('UI Components', { gap: 20 });
  const bCard = card({ name: 'Buttons', pad: 20, gap: 12 });
  place(bCard, txt('Primary & Action Buttons', { size: 14, weight: 'bold' }));
  const br = hFrame('Row', { gap: 8, wrap: true });
  place(br, btn('1-Tap RSVP', 'orange'));
  place(br, btn('Confirm Serving', 'green'));
  place(br, btn('Open Scanner', 'blue'));
  place(br, btn('Make a Commitment', 'gold'));
  place(br, btn('Secondary', 'secondary'));
  place(bCard, br, { fillW: true });
  place(compRow, bCard, { fillW: true });

  const tCard = card({ name: 'Status Pills', pad: 20, gap: 12 });
  place(tCard, txt('Status & Role Badges', { size: 14, weight: 'bold' }));
  const tr = hFrame('Row', { gap: 8, wrap: true });
  place(tr, badge('Confirmed ✓', COLORS.successSoft, COLORS.success));
  place(tr, badge('Pending Approval', COLORS.warningSoft, COLORS.gold));
  place(tr, badge('QR Verified', COLORS.blueSoft, COLORS.blueDark));
  place(tr, badge('Worship Leader', COLORS.purpleSoft, COLORS.purple));
  place(tr, badge('Web Push Ready', COLORS.orangeSoft, COLORS.orange));
  place(tCard, tr, { fillW: true });
  place(compRow, tCard, { fillW: true });
  place(frame, compRow, { fillW: true });

  return frame;
}

// ---------------------------------------------------------------------------
// Mode 1: Client Mode PWA Shell (390 x 844)
// ---------------------------------------------------------------------------
function buildPwaShell(frameName, activeTab, buildBody, darkBg = false) {
  const phone = vFrame(frameName, {
    w: 390,
    h: 844,
    fills: solid(darkBg ? COLORS.black : COLORS.bgLight),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    radius: 36,
    stroke: darkBg ? '#27272A' : COLORS.slate300,
    strokeWeight: 2,
    effects: dropShadow(16, 40, 0.16),
    clips: true,
    justify: 'SPACE_BETWEEN',
  });

  // Top PWA Header
  const top = vFrame('PWA Header', {
    fills: solid(darkBg ? '#111114' : COLORS.white),
    stroke: darkBg ? '#27272A' : COLORS.slate200,
    padX: 18,
    padTop: 14,
    padBottom: 12,
    gap: 10,
  });
  const statusBar = hFrame('Status Bar', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
  place(statusBar, txt('9:41', { size: 11, weight: 'bold', color: darkBg ? COLORS.white : COLORS.slate900 }));
  place(statusBar, txt('PWA • powerstation.my', { size: 10, weight: 'medium', color: COLORS.slate400 }));
  place(top, statusBar, { fillW: true });

  const navRow = hFrame('Brand Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
  const brand = hFrame('Brand', { gap: 8, align: 'CENTER' });
  const logo = hFrame('Logo', { w: 28, h: 28, fills: linearGrad(COLORS.orange, COLORS.goldLight), radius: 8, align: 'CENTER', justify: 'CENTER', primarySizing: 'FIXED', counterSizing: 'FIXED' });
  place(logo, txt('活', { size: 13, weight: 'black', color: COLORS.black }));
  place(brand, logo);
  const bt = vFrame('Title', { gap: 1 });
  place(bt, txt('Power Station 活力站', { size: 14, weight: 'black', color: darkBg ? COLORS.white : COLORS.slate900 }));
  place(bt, txt('LCMS Balakong', { size: 10, color: COLORS.slate500 }));
  place(brand, bt);
  place(navRow, brand);

  const pills = hFrame('Header Actions', { gap: 6, align: 'CENTER' });
  place(pills, badge('EN / 中', darkBg ? '#27272A' : COLORS.slate100, darkBg ? COLORS.white : COLORS.slate700));
  place(pills, badge('🔔', darkBg ? '#27272A' : COLORS.orangeSoft, COLORS.orange));
  place(navRow, pills);
  place(top, navRow, { fillW: true });
  place(phone, top, { fillW: true });

  // Scrollable Content
  const content = vFrame('Content', { pad: 16, gap: 14, clips: true });
  buildBody(content);
  place(phone, content, { fillW: true, fillH: true });

  // Bottom 5-Tab Bar
  const tabBar = hFrame('Bottom Tab Bar', {
    fills: solid(darkBg ? '#111114' : COLORS.white),
    stroke: darkBg ? '#27272A' : COLORS.slate200,
    padX: 10,
    padTop: 10,
    padBottom: 16,
    justify: 'SPACE_BETWEEN',
    align: 'CENTER',
  });
  const tabs = [
    ['Home', '⌂'],
    ['Events', '◷'],
    ['Teaching', '▶'],
    ['Gallery', '◫'],
    ['Connect', '✦'],
  ];
  for (const [label, icon] of tabs) {
    const act = label === activeTab;
    const item = vFrame('Tab / ' + label, { gap: 3, align: 'CENTER', padX: 8, padY: 4 });
    place(item, txt(icon, { size: 15, weight: 'bold', color: act ? COLORS.orange : COLORS.slate400 }));
    place(item, txt(label, { size: 10, weight: act ? 'bold' : 'medium', color: act ? COLORS.orange : COLORS.slate500 }));
    place(tabBar, item);
  }
  place(phone, tabBar, { fillW: true });

  return phone;
}

// PWA 01 — Home
function buildPwaHome() {
  return buildPwaShell('PWA 01 — Home (390×844)', 'Home', (c) => {
    // Next Service Card
    const nextSvc = vFrame('Next Service Card', {
      fills: linearGrad('#18181B', '#3B1808', false),
      radius: 16,
      pad: 18,
      gap: 8,
    });
    const top = hFrame('Top', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(top, badge('NEXT SERVICE • IN 2 DAYS', COLORS.orange, COLORS.white));
    place(top, txt('10:00 AM', { size: 11, weight: 'bold', color: COLORS.goldLight }));
    place(nextSvc, top, { fillW: true });
    place(nextSvc, txt('Sunday Celebration Service', { size: 18, weight: 'black', color: COLORS.white }));
    place(nextSvc, txt('Sun, Dec 6 • Main Sanctuary, LCMS Balakong', { size: 12, color: COLORS.slate300 }));
    const ctaRow = hFrame('CTAs', { gap: 8, padTop: 4 });
    place(ctaRow, btn('1-Tap Check-In Pass', 'orange', true));
    place(ctaRow, btn('Setlist', 'secondary', true));
    place(nextSvc, ctaRow);
    place(c, nextSvc, { fillW: true });

    // Worship Serving RSVP Card
    const rsvp = card({ name: 'Worship Serving RSVP', pad: 16, gap: 10, stroke: COLORS.blue });
    const rh = hFrame('Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(rh, txt('Your Worship Serving RSVP', { size: 14, weight: 'bold' }));
    place(rh, badge('Awaiting RSVP', COLORS.warningSoft, COLORS.gold));
    place(rsvp, rh, { fillW: true });
    place(rsvp, txt('Role: Acoustic Guitar • Sunday, Dec 6 (Rehearsal Sat 4 PM)', { size: 12, color: COLORS.slate600, width: 320 }));
    const btns = hFrame('Actions', { gap: 8 });
    place(btns, btn('✓ Confirm Serving', 'green', true), { fillW: true });
    place(btns, btn('✕ Decline', 'dangerSoft', true));
    place(rsvp, btns, { fillW: true });
    place(c, rsvp, { fillW: true });

    // Latest News
    const nh = hFrame('News Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(nh, txt('Latest News 教会消息', { size: 15, weight: 'bold' }));
    place(nh, txt('View all →', { size: 11, weight: 'semibold', color: COLORS.orange }));
    place(c, nh, { fillW: true });

    const newsItems = [
      ['December Food Bank Drive', 'Dec 1 – Dec 20 • Bless 100 local families', 'OUTREACH'],
      ['Baptism Class Registration Open', 'Starts Dec 12 • Sign up with Ps. Daniel', 'MINISTRY'],
      ['Christmas Eve Candlelight Service', 'Dec 24, 7:30 PM • Invite friends & family', 'SPECIAL'],
    ];
    for (const [title, sub, tag] of newsItems) {
      const nc = card({ name: 'News / ' + title, pad: 12, gap: 4 });
      const row = hFrame('Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(row, txt(title, { size: 13, weight: 'bold' }));
      place(row, badge(tag, COLORS.slate100, COLORS.slate700));
      place(nc, row, { fillW: true });
      place(nc, txt(sub, { size: 11, color: COLORS.slate500 }));
      place(c, nc, { fillW: true });
    }
  });
}

// PWA 02 — Events (1-Tap RSVP + QR Pass)
function buildPwaEvents() {
  return buildPwaShell('PWA 02 — Events & QR Pass (390×844)', 'Events', (c) => {
    const filters = hFrame('Filter Pills', { gap: 8 });
    place(filters, badge('Upcoming (6)', COLORS.charcoal, COLORS.white));
    place(filters, badge('My RSVPs (2)', COLORS.orangeSoft, COLORS.orange));
    place(filters, badge('Past', COLORS.slate100, COLORS.slate600));
    place(c, filters);

    // Event 1 with 1-Tap RSVP Confirmed
    const ev1 = card({ name: 'Event / Christmas Eve', pad: 14, gap: 10 });
    const e1Top = hFrame('Top', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(e1Top, badge('DEC 24 • 7:30 PM', COLORS.orangeSoft, COLORS.orange));
    place(e1Top, badge('Going ✓', COLORS.successSoft, COLORS.success));
    place(ev1, e1Top, { fillW: true });
    place(ev1, txt('Christmas Eve Candlelight Service', { size: 15, weight: 'bold' }));
    place(ev1, txt('Main Sanctuary • 84 attending', { size: 11, color: COLORS.slate500 }));
    place(c, ev1, { fillW: true });

    // QR Check-In Pass Card (Expanded)
    const qrCard = vFrame('QR Check-In Pass', {
      fills: linearGrad('#18181B', '#26262A', true),
      radius: 16,
      pad: 18,
      gap: 12,
      align: 'CENTER',
      stroke: COLORS.orange,
    });
    const qTop = hFrame('Pass Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(qTop, txt('PWA CHECK-IN PASS', { size: 10, weight: 'bold', color: COLORS.goldLight, letterSpacing: 12 }));
    place(qTop, badge('READY TO SCAN', COLORS.success, COLORS.white));
    place(qrCard, qTop, { fillW: true });

    // Stylized QR visual box
    const qrBox = vFrame('QR Code Matrix', {
      w: 148,
      h: 148,
      fills: solid(COLORS.white),
      radius: 12,
      pad: 14,
      gap: 6,
      primarySizing: 'FIXED',
      counterSizing: 'FIXED',
      align: 'CENTER',
      justify: 'CENTER',
    });
    place(qrBox, rect('QR Pattern', 100, 100, solid(COLORS.charcoal), 6));
    place(qrBox, txt('BLK-2026-0849', { size: 10, weight: 'bold', color: COLORS.slate700 }));
    place(qrCard, qrBox);

    place(qrCard, txt('Jonathan Chong • Member', { size: 14, weight: 'bold', color: COLORS.white }));
    place(qrCard, txt('Show this QR pass to the usher at the sanctuary entrance.', { size: 11, color: COLORS.slate400, align: 'CENTER', width: 290 }));
    place(c, qrCard, { fillW: true });

    // Event 2 with 1-Tap RSVP button
    const ev2 = card({ name: 'Event / Youth Prayer Night', pad: 14, gap: 8 });
    const e2Row = hFrame('Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const e2Info = vFrame('Info', { gap: 2 });
    place(e2Info, txt('Youth Prayer & Worship Night', { size: 14, weight: 'bold' }));
    place(e2Info, txt('Fri, Dec 11 • 8:00 PM • Youth Hall', { size: 11, color: COLORS.slate500 }));
    place(e2Row, e2Info);
    place(e2Row, btn('1-Tap RSVP', 'orange', true));
    place(ev2, e2Row, { fillW: true });
    place(c, ev2, { fillW: true });
  });
}

// PWA 03 — Teaching (YouTube, Drive PDF, Sermon Notes, Setlist Chords)
function buildPwaTeaching() {
  return buildPwaShell('PWA 03 — Teaching & Chords (390×844)', 'Teaching', (c) => {
    // YouTube Embed Card
    const yt = vFrame('YouTube Sermon Embed', {
      fills: linearGrad('#1E1B4B', '#0F172A', false),
      radius: 14,
      h: 170,
      primarySizing: 'FIXED',
      pad: 14,
      justify: 'SPACE_BETWEEN',
    });
    place(yt, badge('YOUTUBE • 42:18', COLORS.danger, COLORS.white));
    const playWrap = hFrame('Play', { justify: 'CENTER', align: 'CENTER' });
    const playBtn = hFrame('Play Circle', { w: 46, h: 46, fills: solid(COLORS.orange), radius: 99, align: 'CENTER', justify: 'CENTER', primarySizing: 'FIXED', counterSizing: 'FIXED' });
    place(playBtn, txt('▶', { size: 16, weight: 'bold', color: COLORS.white }));
    place(playWrap, playBtn);
    place(yt, playWrap, { fillW: true });
    place(yt, txt('Walking in Unshakeable Hope • Ps. Daniel Tan', { size: 13, weight: 'bold', color: COLORS.white }));
    place(c, yt, { fillW: true });

    // Google Drive Study PDF Card
    const pdf = card({ name: 'Google Drive Study PDF', pad: 12, gap: 0 });
    const pr = hFrame('PDF Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const pl = vFrame('Info', { gap: 2 });
    place(pl, txt('📄 Small Group Study Guide (PDF)', { size: 13, weight: 'bold' }));
    place(pl, txt('Google Drive • Romans 8 • EN & 中文', { size: 11, color: COLORS.slate500 }));
    place(pr, pl);
    place(pr, btn('Open PDF', 'blue', true));
    place(pdf, pr, { fillW: true });
    place(c, pdf, { fillW: true });

    // Sermon Notes
    const notes = card({ name: 'Sermon Notes', pad: 14, gap: 6 });
    place(notes, txt('Sermon Notes 讲道笔记', { size: 14, weight: 'bold' }));
    place(notes, txt('1. Hope is anchored in God’s promise, not circumstances (Rom 8:28).', { size: 12, color: COLORS.slate700, width: 324, lineHeight: 18 }));
    place(notes, txt('2. Community strengthens faith when we carry one another’s burdens.', { size: 12, color: COLORS.slate700, width: 324, lineHeight: 18 }));
    place(c, notes, { fillW: true });

    // Worship Setlist & Chords
    const sl = card({ name: 'Setlist & Chords', pad: 14, gap: 8 });
    place(sl, txt('Sunday Setlist & Chords 敬拜诗歌', { size: 14, weight: 'bold' }));
    const songs = [
      ['Goodness of God', 'Key: A', 'Chords →'],
      ['恩典之路 (Path of Grace)', 'Key: G', 'Chords →'],
      ['Way Maker', 'Key: E', 'Chords →'],
    ];
    for (const [title, key, act] of songs) {
      const sr = hFrame('Song', { justify: 'SPACE_BETWEEN', align: 'CENTER', padY: 4 });
      place(sr, txt(title, { size: 12, weight: 'semibold' }));
      const right = hFrame('Right', { gap: 6, align: 'CENTER' });
      place(right, badge(key, COLORS.warningSoft, COLORS.gold));
      place(right, txt(act, { size: 11, weight: 'bold', color: COLORS.orange }));
      place(sr, right);
      place(sl, sr, { fillW: true });
    }
    place(c, sl, { fillW: true });
  });
}

// PWA 04 — Gallery (Google Drive Photo Albums)
function buildPwaGallery() {
  return buildPwaShell('PWA 04 — Gallery (390×844)', 'Gallery', (c) => {
    const hdr = vFrame('Header', { gap: 4 });
    place(hdr, txt('Photo Albums 活动相册', { size: 18, weight: 'black' }));
    place(hdr, txt('Synced directly from Power Station Google Drive', { size: 12, color: COLORS.slate500 }));
    place(c, hdr, { fillW: true });

    const chips = hFrame('Chips', { gap: 6 });
    place(chips, badge('All Albums', COLORS.charcoal, COLORS.white));
    place(chips, badge('Sunday', COLORS.slate100, COLORS.slate700));
    place(chips, badge('Youth', COLORS.slate100, COLORS.slate700));
    place(chips, badge('Outreach', COLORS.slate100, COLORS.slate700));
    place(c, chips);

    const albums = [
      [
        ['Christmas Outreach', '48 photos • Dec 2026', '#7C2D12', '#431407'],
        ['Youth Camp 2026', '120 photos • Nov 2026', '#1E3A8A', '#172554'],
      ],
      [
        ['Baptism Sunday', '64 photos • Oct 2026', '#065F46', '#064E3B'],
        ['Worship Night', '36 photos • Oct 2026', '#581C87', '#3B0764'],
      ],
      [
        ['Family Picnic', '52 photos • Sep 2026', '#0369A1', '#0C4A6E'],
        ['Anniversary 2026', '95 photos • Aug 2026', '#9A3412', '#431407'],
      ],
    ];

    for (const pair of albums) {
      const row = hFrame('Album Row', { gap: 12 });
      for (const [title, meta, c1, c2] of pair) {
        const ac = card({ name: 'Album / ' + title, pad: 0, gap: 0 });
        const img = vFrame('Thumb', { fills: linearGrad(c1, c2), h: 112, primarySizing: 'FIXED', pad: 10, justify: 'SPACE_BETWEEN' });
        place(img, badge('DRIVE', COLORS.black, COLORS.white));
        place(ac, img, { fillW: true });
        const body = vFrame('Info', { pad: 10, gap: 2 });
        place(body, txt(title, { size: 13, weight: 'bold' }));
        place(body, txt(meta, { size: 10, color: COLORS.slate500 }));
        place(ac, body, { fillW: true });
        place(row, ac, { fillW: true });
      }
      place(c, row, { fillW: true });
    }
  });
}

// PWA 05 — Connect (Next-Step / Salvation Card)
function buildPwaConnect() {
  return buildPwaShell('PWA 05 — Connect & Salvation (390×844)', 'Connect', (c) => {
    // Dark Gold Next-Step / Salvation Hero Card
    const salv = vFrame('Salvation Hero Card', {
      fills: linearGrad('#1C1508', '#0A0A0A', true),
      radius: 18,
      pad: 22,
      gap: 12,
      stroke: COLORS.gold,
    });
    place(salv, txt('NEXT STEP • 认识救恩', { size: 10, weight: 'bold', color: COLORS.goldLight, letterSpacing: 16 }));
    place(salv, txt('Begin a New Life in Christ', { size: 22, weight: 'black', color: COLORS.white }));
    place(salv, txt('Have questions about faith or ready to say yes to Jesus? Let our pastors pray with you and walk alongside you.', {
      size: 12,
      color: COLORS.slate300,
      width: 310,
      lineHeight: 19,
    }));
    place(salv, btn('I Decided to Follow Jesus', 'gold'));
    place(c, salv, { fillW: true });

    // Quick Connect Cards
    place(c, txt('Connect With Power Station', { size: 15, weight: 'bold', color: COLORS.white }));
    const actions = [
      ['🙏 Submit a Prayer Request', 'Shared confidentially with our pastoral team', 'Open →'],
      ['👥 Join a Cell Group 小组', 'Weekly fellowship in Balakong & Cheras', 'Join →'],
      ['🎸 Serve in Worship & Media', 'Musicians, vocalists, PA & projection crew', 'Apply →'],
      ['💬 Message a Pastor', 'Questions, baptism, or pastoral care', 'Chat →'],
    ];
    for (const [title, sub, cta] of actions) {
      const ac = card({ name: title, dark: true, pad: 14, gap: 0 });
      const row = hFrame('Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      const left = vFrame('Info', { gap: 2 });
      place(left, txt(title, { size: 13, weight: 'bold', color: COLORS.white }));
      place(left, txt(sub, { size: 11, color: COLORS.slate400 }));
      place(row, left);
      place(row, txt(cta, { size: 12, weight: 'bold', color: COLORS.goldLight }));
      place(ac, row, { fillW: true });
      place(c, ac, { fillW: true });
    }
  }, true);
}

// ---------------------------------------------------------------------------
// Mode 2: Church Admin Studio Shell (/studio/*, 1440 x 900)
// ---------------------------------------------------------------------------
function buildStudioShell(frameName, activeNav, roleLabel, buildMain) {
  const root = hFrame(frameName, {
    w: 1440,
    h: 900,
    fills: solid(COLORS.bgLight),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    clips: true,
  });

  // Left Studio Sidebar (256px)
  const sb = vFrame('Studio Sidebar', {
    w: 256,
    fills: solid(COLORS.charcoal),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
    padX: 16,
    padY: 24,
    gap: 20,
    justify: 'SPACE_BETWEEN',
  });

  const topGroup = vFrame('Top', { gap: 20 });
  const brand = vFrame('Brand', { gap: 6 });
  const brRow = hFrame('Row', { gap: 10, align: 'CENTER' });
  const logo = hFrame('Logo', { w: 32, h: 32, fills: linearGrad(COLORS.orange, COLORS.goldLight), radius: 8, align: 'CENTER', justify: 'CENTER', primarySizing: 'FIXED', counterSizing: 'FIXED' });
  place(logo, txt('活', { size: 15, weight: 'black', color: COLORS.black }));
  place(brRow, logo);
  const bt = vFrame('Text', { gap: 1 });
  place(bt, txt('POWER STATION', { size: 15, weight: 'black', color: COLORS.white }));
  place(bt, txt('Admin Studio (/studio)', { size: 11, color: COLORS.slate400 }));
  place(brRow, bt);
  place(brand, brRow);
  place(brand, badge('ROLE: ' + roleLabel, COLORS.orange, COLORS.white));
  place(topGroup, brand, { fillW: true });

  const nav = vFrame('Studio Nav', { gap: 4 });
  const navItems = [
    ['Overview', 'Overview & Approvals'],
    ['Worship', 'Worship & Rehearsal'],
    ['Scanner', 'QR Check-In Scanner'],
    ['CMS', 'Teaching, News & Albums'],
    ['CRM', 'Next-Step CRM & Push'],
  ];
  for (const [key, label] of navItems) {
    const act = key === activeNav;
    const row = hFrame('Nav / ' + key, {
      fills: act ? solid(COLORS.orange) : [],
      radius: 8,
      padX: 12,
      padY: 10,
      align: 'CENTER',
    });
    place(row, txt(label, { size: 13, weight: act ? 'bold' : 'medium', color: act ? COLORS.white : COLORS.slate400 }));
    place(nav, row, { fillW: true });
  }
  place(topGroup, nav, { fillW: true });
  place(sb, topGroup, { fillW: true });

  const bottomLink = hFrame('Back to Client', { fills: solid('#26262A'), radius: 8, padX: 12, padY: 10, justify: 'SPACE_BETWEEN', align: 'CENTER' });
  place(bottomLink, txt('↗ Open Client PWA (/*)', { size: 12, weight: 'semibold', color: COLORS.white }));
  place(sb, bottomLink, { fillW: true });

  place(root, sb, { fillH: true });

  // Main Right Area (1184px)
  const right = vFrame('Studio Body', {
    w: 1184,
    fills: solid(COLORS.bgLight),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    h: 900,
  });

  const topbar = hFrame('Studio TopBar', {
    fills: solid(COLORS.white),
    stroke: COLORS.slate200,
    padX: 32,
    padY: 14,
    justify: 'SPACE_BETWEEN',
    align: 'CENTER',
  });
  place(topbar, txt('/studio/' + activeNav.toLowerCase(), { size: 12, weight: 'semibold', color: COLORS.slate500 }));
  const tr = hFrame('Right Actions', { gap: 12, align: 'CENTER' });
  place(tr, badge('EN / 简体中文', COLORS.slate100, COLORS.slate700));
  place(tr, txt('Ps. Daniel Tan (Admin)', { size: 13, weight: 'semibold' }));
  place(topbar, tr);
  place(right, topbar, { fillW: true });

  const content = vFrame('Studio Content', { padX: 32, padY: 24, gap: 20 });
  buildMain(content);
  place(right, content, { fillW: true, fillH: true });

  place(root, right);
  return root;
}

// Studio 01 — Overview & Member Approvals
function buildStudioOverview() {
  return buildStudioShell('Studio 01 — Overview & Approvals (1440×900)', 'Overview', 'ADMIN / LEADER', (c) => {
    const hdr = hFrame('Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const l = vFrame('Title', { gap: 2 });
    place(l, txt('Studio Overview & Member Approvals', { size: 24, weight: 'black' }));
    place(l, txt('Monitor Sunday attendance, approve new PWA accounts, and manage ministry access.', { size: 13, color: COLORS.slate500 }));
    place(hdr, l);
    place(hdr, btn('+ Invite Leader', 'orange'));
    place(c, hdr, { fillW: true });

    // 4 KPI Cards
    const kpis = hFrame('KPI Grid', { gap: 16 });
    const kpiData = [
      ['Pending Approvals', '6', 'Requires admin review', COLORS.orange],
      ['Sunday RSVPs (Dec 6)', '118', '+14% vs last week', COLORS.blue],
      ['Worship Volunteers', '34', '8/8 roles filled', COLORS.success],
      ['Salvation Decisions', '24', '5 awaiting follow-up', COLORS.gold],
    ];
    for (const [label, val, sub, accent] of kpiData) {
      const k = card({ name: 'KPI / ' + label, pad: 18, gap: 6 });
      place(k, txt(label, { size: 12, weight: 'semibold', color: COLORS.slate500 }));
      place(k, txt(val, { size: 32, weight: 'black', color: accent }));
      place(k, txt(sub, { size: 11, color: COLORS.slate500 }));
      place(kpis, k, { fillW: true });
    }
    place(c, kpis, { fillW: true });

    // Pending Approvals Table
    const tbl = card({ name: 'Pending Member Approvals', pad: 20, gap: 14 });
    const th = hFrame('Table Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(th, txt('Pending Member Approvals Queue (6)', { size: 16, weight: 'bold' }));
    place(th, inputBox('Filter by name or email...', { trailing: '⌕' }));
    place(tbl, th, { fillW: true });

    const rows = [
      ['Emily Tan', 'emily.tan@gmail.com', 'Dec 4, 2026', 'Member', 'Pending'],
      ['Joshua Lim', 'joshua.lim@outlook.com', 'Dec 4, 2026', 'Worship Team', 'Pending'],
      ['Grace Wong', 'grace.wong@gmail.com', 'Dec 3, 2026', 'Member', 'Pending'],
      ['Caleb Chong', 'caleb.c@gmail.com', 'Dec 2, 2026', 'Media / PA', 'Pending'],
      ['Hannah Lee', 'hannah.lee@gmail.com', 'Dec 1, 2026', 'Editor', 'Pending'],
    ];
    for (const [name, email, dt, role] of rows) {
      const r = hFrame('Row / ' + name, {
        fills: solid(COLORS.bgLight),
        radius: 8,
        padX: 16,
        padY: 12,
        justify: 'SPACE_BETWEEN',
        align: 'CENTER',
      });
      const info = vFrame('User', { gap: 2, w: 260, counterSizing: 'FIXED' });
      place(info, txt(name, { size: 13, weight: 'bold' }));
      place(info, txt(email, { size: 11, color: COLORS.slate500 }));
      place(r, info);
      place(r, txt('Applied ' + dt, { size: 12, color: COLORS.slate500 }));
      place(r, badge('Role: ' + role + ' ▾', COLORS.blueSoft, COLORS.blueDark));
      const acts = hFrame('Actions', { gap: 8 });
      place(acts, btn('Approve', 'green', true));
      place(acts, btn('Reject', 'dangerSoft', true));
      place(r, acts);
      place(tbl, r, { fillW: true });
    }
    place(c, tbl, { fillW: true });
  });
}

// Studio 02 — Worship & Rehearsal Planner
function buildStudioWorship() {
  return buildStudioShell('Studio 02 — Worship & Rehearsal Planner (1440×900)', 'Worship', 'WORSHIP LEADER', (c) => {
    const hdr = hFrame('Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const l = vFrame('Title', { gap: 2 });
    place(l, txt('Worship & Rehearsal Planner', { size: 24, weight: 'black' }));
    place(l, txt('Sunday Celebration Service — Dec 6, 2026 • Rehearsal: Sat Dec 5, 4:00 PM', { size: 13, color: COLORS.slate500 }));
    place(hdr, l);
    const r = hFrame('Actions', { gap: 10 });
    place(r, btn('Notify Team via Push', 'blue'));
    place(r, btn('Save Plan', 'orange'));
    place(hdr, r);
    place(c, hdr, { fillW: true });

    const split = hFrame('Workspace', { gap: 20 });

    // Left: Band Roster & RSVPs
    const left = card({ name: 'Band Roster & RSVP Status', pad: 20, gap: 12 });
    const lh = hFrame('Hdr', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(lh, txt('Band Roster & Serving RSVPs', { size: 16, weight: 'bold' }));
    place(lh, badge('6/7 Confirmed', COLORS.successSoft, COLORS.success));
    place(left, lh, { fillW: true });

    const roster = [
      ['Worship Leader', 'Rachel Lim', 'Confirmed ✓', COLORS.successSoft, COLORS.success],
      ['Vocalist', 'Sarah Koh', 'Confirmed ✓', COLORS.successSoft, COLORS.success],
      ['Keyboard', 'Grace Tan', 'Confirmed ✓', COLORS.successSoft, COLORS.success],
      ['Acoustic Guitar', 'Jonathan Chong', 'Pending RSVP', COLORS.warningSoft, COLORS.gold],
      ['Electric Guitar', 'Samuel Ng', 'Confirmed ✓', COLORS.successSoft, COLORS.success],
      ['Drums', 'Marcus Lee', 'Confirmed ✓', COLORS.successSoft, COLORS.success],
      ['PA & Projection', 'David Yap', 'Confirmed ✓', COLORS.successSoft, COLORS.success],
    ];
    for (const [role, person, status, bg, fg] of roster) {
      const row = hFrame('Role / ' + role, { fills: solid(COLORS.bgLight), radius: 8, padX: 14, padY: 11, justify: 'SPACE_BETWEEN', align: 'CENTER' });
      const info = vFrame('Info', { gap: 1 });
      place(info, txt(role, { size: 11, weight: 'bold', color: COLORS.slate500 }));
      place(info, txt(person, { size: 13, weight: 'bold' }));
      place(row, info);
      place(row, badge(status, bg, fg));
      place(left, row, { fillW: true });
    }
    place(split, left, { fillW: true });

    // Right: Setlist & Chords Builder
    const right = card({ name: 'Setlist & Chords Builder', pad: 20, gap: 12 });
    const rh = hFrame('Hdr', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(rh, txt('Order of Worship & Chords', { size: 16, weight: 'bold' }));
    place(rh, btn('+ Add Song', 'secondary', true));
    place(right, rh, { fillW: true });

    const songs = [
      ['01', 'Goodness of God', 'Bethel Music • 63 BPM', 'Key: A'],
      ['02', 'Way Maker', 'Sinach • 68 BPM', 'Key: E'],
      ['03', '恩典之路 (Path of Grace)', 'Stream of Praise • 72 BPM', 'Key: G'],
      ['04', 'Build My Life', 'Housefires • 70 BPM', 'Key: G'],
    ];
    for (const [num, title, meta, key] of songs) {
      const row = hFrame('Song / ' + title, { fills: solid(COLORS.bgLight), radius: 8, padX: 14, padY: 12, justify: 'SPACE_BETWEEN', align: 'CENTER' });
      const lf = hFrame('Left', { gap: 12, align: 'CENTER' });
      place(lf, txt(num, { size: 13, weight: 'black', color: COLORS.orange }));
      const st = vFrame('Info', { gap: 2 });
      place(st, txt(title, { size: 13, weight: 'bold' }));
      place(st, txt(meta, { size: 11, color: COLORS.slate500 }));
      place(lf, st);
      place(row, lf);
      const rg = hFrame('Right', { gap: 8, align: 'CENTER' });
      place(rg, badge(key, COLORS.warningSoft, COLORS.gold));
      place(rg, badge('PDF Chords', COLORS.slate200, COLORS.slate700));
      place(row, rg);
      place(right, row, { fillW: true });
    }

    const reh = card({ name: 'Rehearsal Notes', pad: 14, gap: 6, stroke: COLORS.blue });
    place(reh, txt('Rehearsal Notes (Synced to Client PWA)', { size: 12, weight: 'bold', color: COLORS.blueDark }));
    place(reh, txt('Acoustic starts solo on Verse 1 of Goodness of God. Transition smoothly from Way Maker into Path of Grace (G).', { size: 12, color: COLORS.slate600, width: 470, lineHeight: 18 }));
    place(right, reh, { fillW: true });

    place(split, right, { fillW: true });
    place(c, split, { fillW: true });
  });
}

// Studio 03 — Browser QR Check-In Scanner
function buildStudioScanner() {
  return buildStudioShell('Studio 03 — Browser QR Check-In Scanner (1440×900)', 'Scanner', 'USHER / ADMIN', (c) => {
    const hdr = hFrame('Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const l = vFrame('Title', { gap: 2 });
    place(l, txt('Browser QR Check-In Scanner', { size: 24, weight: 'black' }));
    place(l, txt('Sunday Celebration Service — Dec 6, 2026 • Runs directly in Chrome/Safari (no native app)', { size: 13, color: COLORS.slate500 }));
    place(hdr, l);
    place(hdr, badge('● CAMERA ACTIVE', COLORS.successSoft, COLORS.success));
    place(c, hdr, { fillW: true });

    const split = hFrame('Scanner Layout', { gap: 20 });

    // Left: Camera Viewfinder
    const cam = vFrame('Camera Viewfinder', {
      fills: linearGrad('#0F1014', '#1C1D24', true),
      radius: 16,
      pad: 28,
      gap: 20,
      align: 'CENTER',
      justify: 'CENTER',
      h: 640,
      primarySizing: 'FIXED',
    });
    place(cam, badge('SCANNING MEMBER PWA QR PASS', COLORS.orange, COLORS.white));
    const reticle = vFrame('QR Reticle Frame', {
      w: 280,
      h: 280,
      fills: solid(COLORS.white, 0.04),
      stroke: COLORS.orange,
      strokeWeight: 3,
      radius: 20,
      primarySizing: 'FIXED',
      counterSizing: 'FIXED',
      align: 'CENTER',
      justify: 'CENTER',
      gap: 10,
    });
    place(reticle, rect('Scan Line', 220, 3, solid(COLORS.orange), 2));
    place(reticle, txt('Align QR code inside frame', { size: 12, weight: 'semibold', color: COLORS.slate300 }));
    place(cam, reticle);

    const toast = hFrame('Last Verified Toast', { fills: solid(COLORS.success), radius: 10, padX: 16, padY: 12, gap: 10, align: 'CENTER' });
    place(toast, txt('✓ Checked In: Jonathan Chong (BLK-2026-0849) • 9:48 AM', { size: 13, weight: 'bold', color: COLORS.white }));
    place(cam, toast);

    place(cam, inputBox('Manual fallback: type member name or code...', { dark: true, trailing: 'Check In ↵' }), { fillW: true });
    place(split, cam, { fillW: true });

    // Right: Live Attendance & Recent Feed
    const feed = card({ name: 'Live Attendance Panel', pad: 20, gap: 14 });
    place(feed, txt('Live Attendance', { size: 16, weight: 'bold' }));
    const meter = hFrame('Meter', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(meter, txt('84 / 120', { size: 34, weight: 'black', color: COLORS.orange }));
    place(meter, badge('70% Checked In', COLORS.orangeSoft, COLORS.orange));
    place(feed, meter, { fillW: true });
    place(feed, rect('Progress Track', 460, 10, solid(COLORS.slate200), 99), { fillW: true });

    place(feed, txt('Recent Check-Ins', { size: 14, weight: 'bold' }));
    const checkins = [
      ['Jonathan Chong', '9:48 AM', 'QR Pass'],
      ['Rachel Lim', '9:45 AM', 'QR Pass'],
      ['Grace Tan', '9:42 AM', 'QR Pass'],
      ['Marcus Lee', '9:39 AM', 'Manual'],
      ['Sarah Koh', '9:35 AM', 'QR Pass'],
      ['David Yap', '9:31 AM', 'QR Pass'],
    ];
    for (const [name, time, method] of checkins) {
      const row = hFrame('CheckIn / ' + name, { fills: solid(COLORS.bgLight), radius: 8, padX: 14, padY: 10, justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(row, txt('✓ ' + name, { size: 13, weight: 'semibold' }));
      const rg = hFrame('Meta', { gap: 8, align: 'CENTER' });
      place(rg, badge(method, COLORS.blueSoft, COLORS.blueDark));
      place(rg, txt(time, { size: 11, color: COLORS.slate500 }));
      place(row, rg);
      place(feed, row, { fillW: true });
    }
    place(split, feed, { fillW: true });

    place(c, split, { fillW: true });
  });
}

// Studio 04 — Teaching, News & Album CMS
function buildStudioCms() {
  return buildStudioShell('Studio 04 — Teaching, News & Album CMS (1440×900)', 'CMS', 'EDITOR / ADMIN', (c) => {
    const hdr = hFrame('Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const l = vFrame('Title', { gap: 2 });
    place(l, txt('Teaching, News & Photo Album CMS', { size: 24, weight: 'black' }));
    place(l, txt('Publish YouTube sermons, Google Drive study PDFs, church news, and Drive photo albums.', { size: 13, color: COLORS.slate500 }));
    place(hdr, l);
    place(hdr, btn('+ New Content', 'orange'));
    place(c, hdr, { fillW: true });

    const tabs = hFrame('CMS Tabs', { gap: 8 });
    place(tabs, btn('Teaching & Sermons (14)', 'primary', true));
    place(tabs, btn('News & Notices (8)', 'secondary', true));
    place(tabs, btn('Google Drive Albums (12)', 'secondary', true));
    place(c, tabs);

    const split = hFrame('CMS Split', { gap: 20 });

    // Left: Published Items List
    const list = card({ name: 'Published Teachings', pad: 20, gap: 12 });
    place(list, txt('Recent Teachings & Resources', { size: 15, weight: 'bold' }));
    const items = [
      ['Walking in Unshakeable Hope', 'Dec 6, 2026 • Ps. Daniel Tan', 'YouTube + PDF + Setlist'],
      ['Living With Generous Hearts', 'Nov 29, 2026 • Ps. Daniel Tan', 'YouTube + PDF'],
      ['The Power of Praying Together', 'Nov 22, 2026 • Elder Mark Lim', 'YouTube + PDF + Setlist'],
      ['Anchored in Grace (恩典中扎根)', 'Nov 15, 2026 • Ps. Daniel Tan', 'YouTube + PDF'],
    ];
    for (const [title, meta, tags] of items) {
      const row = vFrame('Item', { fills: solid(COLORS.bgLight), radius: 10, pad: 14, gap: 6 });
      const top = hFrame('Top', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(top, txt(title, { size: 14, weight: 'bold' }));
      place(top, badge('Published', COLORS.successSoft, COLORS.success));
      place(row, top, { fillW: true });
      place(row, txt(meta, { size: 11, color: COLORS.slate500 }));
      place(row, badge(tags, COLORS.purpleSoft, COLORS.purple));
      place(list, row, { fillW: true });
    }
    place(split, list, { fillW: true });

    // Right: Quick Editor
    const editor = card({ name: 'Teaching Editor', pad: 20, gap: 12, stroke: COLORS.orange });
    place(editor, txt('Edit / Publish Teaching', { size: 16, weight: 'bold' }));
    place(editor, txt('Title (English & 中文)', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(editor, inputBox('Walking in Unshakeable Hope 走在不动摇的盼望中'), { fillW: true });
    place(editor, txt('YouTube Video URL', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(editor, inputBox('https://youtu.be/powerstation-dec06'), { fillW: true });
    place(editor, txt('Google Drive Study Guide PDF URL', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(editor, inputBox('https://drive.google.com/file/d/study-romans8-pdf'), { fillW: true });
    place(editor, txt('Linked Worship Setlist', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(editor, inputBox('Sunday Celebration — Dec 6 (4 songs)', { trailing: '▾' }), { fillW: true });
    place(editor, txt('Sermon Key Notes', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(editor, inputBox('1. Hope is anchored in God’s promise (Rom 8:28)...', { tall: true }), { fillW: true });
    const saveBar = hFrame('Save', { justify: 'MAX', gap: 10, padTop: 6 });
    place(saveBar, btn('Save Draft', 'secondary'));
    place(saveBar, btn('Publish to Client PWA', 'orange'));
    place(editor, saveBar, { fillW: true });
    place(split, editor, { fillW: true });

    place(c, split, { fillW: true });
  });
}

// Studio 05 — Next-Step CRM & Web Push Composer
function buildStudioCrm() {
  return buildStudioShell('Studio 05 — Next-Step CRM & Web Push (1440×900)', 'CRM', 'PASTOR / ADMIN', (c) => {
    const hdr = hFrame('Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const l = vFrame('Title', { gap: 2 });
    place(l, txt('Next-Step CRM & Web Push Composer', { size: 24, weight: 'black' }));
    place(l, txt('Follow up on Salvation & Connect cards and send instant PWA Web Push notifications.', { size: 13, color: COLORS.slate500 }));
    place(hdr, l);
    place(hdr, badge('286 PWA Push Subscribers', COLORS.orangeSoft, COLORS.orange));
    place(c, hdr, { fillW: true });

    const split = hFrame('CRM Split', { gap: 20 });

    // Left: Next-Step / Salvation CRM
    const crm = card({ name: 'Next-Step CRM Pipeline', pad: 20, gap: 12 });
    const ch = hFrame('Hdr', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(ch, txt('Salvation & Connect Cards', { size: 16, weight: 'bold' }));
    place(ch, badge('5 New', COLORS.orange, COLORS.white));
    place(crm, ch, { fillW: true });

    const leads = [
      ['Kevin Tan', 'Salvation Decision • Dec 4', 'New', COLORS.orangeSoft, COLORS.orange, 'Assigned: Ps. Daniel'],
      ['Mei Ling', 'Join Cell Group • Dec 3', 'Contacted', COLORS.blueSoft, COLORS.blueDark, 'Assigned: Rachel Lim'],
      ['Aaron Goh', 'Prayer Request • Dec 2', 'New', COLORS.orangeSoft, COLORS.orange, 'Unassigned'],
      ['Chloe Lim', 'Salvation Decision • Nov 29', 'Connected', COLORS.successSoft, COLORS.success, 'Balakong Youth Cell'],
    ];
    for (const [name, type, status, bg, fg, note] of leads) {
      const row = vFrame('Lead / ' + name, { fills: solid(COLORS.bgLight), radius: 10, pad: 14, gap: 6 });
      const top = hFrame('Top', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(top, txt(name, { size: 14, weight: 'bold' }));
      place(top, badge(status, bg, fg));
      place(row, top, { fillW: true });
      place(row, txt(type + ' • ' + note, { size: 11, color: COLORS.slate500 }));
      place(crm, row, { fillW: true });
    }
    place(split, crm, { fillW: true });

    // Right: Web Push Composer
    const pushCard = card({ name: 'Web Push Composer', pad: 20, gap: 12, stroke: COLORS.charcoal });
    place(pushCard, txt('PWA Web Push Composer', { size: 16, weight: 'bold' }));
    place(pushCard, txt('Target Audience', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(pushCard, inputBox('All PWA Subscribers (286 devices)', { trailing: '▾' }), { fillW: true });
    place(pushCard, txt('Notification Title', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(pushCard, inputBox('Christmas Eve Candlelight RSVP Open! 🎄'), { fillW: true });
    place(pushCard, txt('Message Body', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(pushCard, inputBox('Tap to grab your 1-tap QR Check-In Pass for Dec 24 at 7:30 PM.', { tall: true }), { fillW: true });
    place(pushCard, txt('Deep Link Route', { size: 11, weight: 'semibold', color: COLORS.slate600 }));
    place(pushCard, inputBox('/events/christmas-eve-2026'), { fillW: true });

    // Live Mobile Preview
    const prev = vFrame('Live Push Preview', { fills: solid(COLORS.charcoal), radius: 12, pad: 14, gap: 4 });
    place(prev, txt('POWER STATION 活力站 • NOW', { size: 10, weight: 'bold', color: COLORS.goldLight }));
    place(prev, txt('Christmas Eve Candlelight RSVP Open! 🎄', { size: 13, weight: 'bold', color: COLORS.white }));
    place(prev, txt('Tap to grab your 1-tap QR Check-In Pass for Dec 24 at 7:30 PM.', { size: 11, color: COLORS.slate300 }));
    place(pushCard, prev, { fillW: true });

    const sendRow = hFrame('Send Row', { justify: 'MAX', gap: 10, padTop: 4 });
    place(sendRow, btn('Send Test to Me', 'secondary'));
    place(sendRow, btn('Send Push Now', 'orange'));
    place(pushCard, sendRow, { fillW: true });

    place(split, pushCard, { fillW: true });
    place(c, split, { fillW: true });
  });
}

// ---------------------------------------------------------------------------
// Auth Flows — Client Mode PWA (390 x 844) & Admin Studio (1440 x 900)
// ---------------------------------------------------------------------------
function buildPwaAuthShell(frameName, backLabel, buildBody) {
  const phone = vFrame(frameName, {
    w: 390,
    h: 844,
    fills: solid(COLORS.bgLight),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    radius: 36,
    stroke: COLORS.slate300,
    strokeWeight: 2,
    effects: dropShadow(16, 40, 0.16),
    clips: true,
    justify: 'SPACE_BETWEEN',
  });

  const top = vFrame('PWA Auth Header', {
    fills: solid(COLORS.white),
    stroke: COLORS.slate200,
    padX: 18,
    padTop: 14,
    padBottom: 12,
    gap: 10,
  });
  const sb = hFrame('Status Bar', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
  place(sb, txt('9:41', { size: 11, weight: 'bold', color: COLORS.slate900 }));
  place(sb, txt('PWA • powerstation.my', { size: 10, weight: 'medium', color: COLORS.slate400 }));
  place(top, sb, { fillW: true });

  const row = hFrame('Top Nav', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
  place(row, txt(backLabel, { size: 12, weight: 'semibold', color: COLORS.slate600 }));
  place(row, badge('EN / 中文', COLORS.slate100, COLORS.slate700));
  place(top, row, { fillW: true });
  place(phone, top, { fillW: true });

  const body = vFrame('Auth Content', { pad: 20, gap: 16 });
  buildBody(body);
  place(phone, body, { fillW: true, fillH: true });

  const foot = hFrame('Footer', { padX: 20, padY: 16, justify: 'CENTER', align: 'CENTER' });
  place(foot, txt('Power Station 活力站 • LCMS Balakong', { size: 11, color: COLORS.slate400 }));
  place(phone, foot, { fillW: true });

  return phone;
}

// PWA 06 — Client Login
function buildPwaLogin() {
  return buildPwaAuthShell('PWA 06 — Client Login (390×844)', '← Home', (c) => {
    const hero = vFrame('Brand Hero', {
      fills: linearGrad('#18181B', '#3B1808', false),
      radius: 18,
      pad: 20,
      gap: 8,
    });
    const br = hFrame('Logo Row', { gap: 10, align: 'CENTER' });
    const logo = hFrame('Logo', { w: 34, h: 34, fills: linearGrad(COLORS.orange, COLORS.goldLight), radius: 10, align: 'CENTER', justify: 'CENTER', primarySizing: 'FIXED', counterSizing: 'FIXED' });
    place(logo, txt('活', { size: 16, weight: 'black', color: COLORS.black }));
    place(br, logo);
    const bt = vFrame('Title', { gap: 1 });
    place(bt, txt('Power Station 活力站', { size: 15, weight: 'black', color: COLORS.white }));
    place(bt, txt('LCMS Balakong • Member Portal', { size: 11, color: COLORS.slate400 }));
    place(br, bt);
    place(hero, br);
    place(hero, txt('Welcome Back 欢迎回来', { size: 22, weight: 'black', color: COLORS.white }));
    place(hero, txt('Sign in to RSVP for Sunday services, access your QR Check-In Pass, and view worship schedules.', {
      size: 12,
      color: COLORS.slate300,
      width: 310,
      lineHeight: 18,
    }));
    place(c, hero, { fillW: true });

    const form = card({ name: 'Login Card', pad: 20, gap: 14 });
    const tabs = hFrame('Mode Switch', { fills: solid(COLORS.slate100), radius: 10, pad: 4, gap: 4 });
    place(tabs, btn('Log In 登录', 'primary', true), { fillW: true });
    const signUpTab = hFrame('Sign Up Tab', { padX: 12, padY: 7, align: 'CENTER', justify: 'CENTER' });
    place(signUpTab, txt('Sign Up 注册', { size: 11, weight: 'semibold', color: COLORS.slate500 }));
    place(tabs, signUpTab, { fillW: true });
    place(form, tabs, { fillW: true });

    const fEmail = vFrame('Email', { gap: 5 });
    place(fEmail, txt('Email Address 邮箱', { size: 11, weight: 'semibold', color: COLORS.slate700 }));
    place(fEmail, inputBox('member@powerstation.my'), { fillW: true });
    place(form, fEmail, { fillW: true });

    const fPass = vFrame('Password', { gap: 5 });
    place(fPass, txt('Password 密码', { size: 11, weight: 'semibold', color: COLORS.slate700 }));
    place(fPass, inputBox('••••••••••••', { trailing: 'Show' }), { fillW: true });
    place(form, fPass, { fillW: true });

    const forgotRow = hFrame('Forgot Link', { justify: 'MAX' });
    place(forgotRow, txt('Forgot password? 忘记密码？', { size: 11, weight: 'semibold', color: COLORS.orange }));
    place(form, forgotRow, { fillW: true });

    place(form, btn('Sign In 登录', 'orange'), { fillW: true });

    const note = hFrame('Approval Note', { fills: solid(COLORS.orangeSoft), radius: 8, padX: 12, padY: 8 });
    place(note, txt('New sign-ups are reviewed by church leaders before activation.', { size: 10, color: COLORS.orange, width: 286, lineHeight: 15 }));
    place(form, note, { fillW: true });
    place(c, form, { fillW: true });

    const guest = hFrame('Guest Row', { justify: 'CENTER' });
    place(guest, txt('Continue as Guest to view events →', { size: 12, weight: 'semibold', color: COLORS.slate600 }));
    place(c, guest, { fillW: true });
  });
}

// PWA 07 — Client Forgot Password
function buildPwaForgotPassword() {
  return buildPwaAuthShell('PWA 07 — Client Forgot Password (390×844)', '← Back to Login', (c) => {
    const iconWrap = hFrame('Icon Badge', { w: 52, h: 52, fills: solid(COLORS.orangeSoft), radius: 16, align: 'CENTER', justify: 'CENTER', primarySizing: 'FIXED', counterSizing: 'FIXED' });
    place(iconWrap, txt('🔑', { size: 22 }));
    place(c, iconWrap);

    const hdr = vFrame('Header', { gap: 6 });
    place(hdr, txt('Reset Password 重置密码', { size: 24, weight: 'black', color: COLORS.slate900 }));
    place(hdr, txt('Enter the email linked to your Power Station account and we will send you a secure reset link.', {
      size: 13,
      color: COLORS.slate500,
      width: 346,
      lineHeight: 20,
    }));
    place(c, hdr, { fillW: true });

    const form = card({ name: 'Reset Form Card', pad: 20, gap: 14 });
    const fEmail = vFrame('Email', { gap: 5 });
    place(fEmail, txt('Email Address 邮箱', { size: 11, weight: 'semibold', color: COLORS.slate700 }));
    place(fEmail, inputBox('member@powerstation.my'), { fillW: true });
    place(form, fEmail, { fillW: true });

    place(form, btn('Send Reset Link 发送重置链接', 'orange'), { fillW: true });

    const ok = vFrame('Success State Preview', { fills: solid(COLORS.successSoft), stroke: COLORS.success, radius: 10, pad: 12, gap: 4 });
    place(ok, txt('✓ Reset link sent!', { size: 12, weight: 'bold', color: COLORS.success }));
    place(ok, txt('Check your inbox (and spam folder) for a password recovery link from Power Station.', {
      size: 11,
      color: COLORS.slate700,
      width: 286,
      lineHeight: 16,
    }));
    place(form, ok, { fillW: true });
    place(c, form, { fillW: true });

    const back = hFrame('Back Row', { justify: 'CENTER', padTop: 6 });
    place(back, txt('← Back to Sign In 返回登录', { size: 12, weight: 'bold', color: COLORS.orange }));
    place(c, back, { fillW: true });
  });
}

// Studio Auth Shell (1440 x 900)
function buildStudioAuthShell(frameName, leftHeadline, leftBody, buildRight) {
  const root = vFrame(frameName, {
    w: 1440,
    h: 900,
    fills: linearGrad('#111114', '#1F1814', false),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    align: 'CENTER',
    justify: 'CENTER',
  });

  const split = hFrame('Studio Auth Card', {
    w: 1000,
    h: 620,
    fills: solid(COLORS.white),
    radius: 20,
    clips: true,
    effects: dropShadow(24, 56, 0.4),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
  });

  // Left Panel (460px)
  const left = vFrame('Studio Presentation', {
    w: 460,
    fills: linearGrad('#1A1A1A', '#2E160B', true),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    h: 620,
    pad: 44,
    justify: 'SPACE_BETWEEN',
  });

  const lTop = vFrame('Top Brand', { gap: 18 });
  const brRow = hFrame('Brand Row', { gap: 10, align: 'CENTER' });
  const logo = hFrame('Logo', { w: 36, h: 36, fills: linearGrad(COLORS.orange, COLORS.goldLight), radius: 10, align: 'CENTER', justify: 'CENTER', primarySizing: 'FIXED', counterSizing: 'FIXED' });
  place(logo, txt('活', { size: 17, weight: 'black', color: COLORS.black }));
  place(brRow, logo);
  const bt = vFrame('Text', { gap: 1 });
  place(bt, txt('POWER STATION 活力站', { size: 15, weight: 'black', color: COLORS.white }));
  place(bt, txt('LCMS Balakong', { size: 11, color: COLORS.slate400 }));
  place(brRow, bt);
  place(lTop, brRow);

  place(lTop, badge('ADMIN STUDIO (/studio)', COLORS.orange, COLORS.white));
  place(lTop, txt(leftHeadline, { size: 32, weight: 'black', color: COLORS.white, width: 372, lineHeight: 38 }));
  place(lTop, txt(leftBody, { size: 13, color: COLORS.slate300, width: 372, lineHeight: 21 }));

  const bullets = vFrame('Capabilities', { gap: 8, padTop: 8 });
  for (const item of [
    '• Role-gated Approvals & Member Directory',
    '• Worship Band Roster & Rehearsal Planner',
    '• Browser QR Check-In Scanner & Live Counter',
    '• Teaching/News/Album CMS & Web Push',
  ]) {
    place(bullets, txt(item, { size: 12, color: COLORS.slate400 }));
  }
  place(lTop, bullets);
  place(left, lTop, { fillW: true });

  const backPwa = hFrame('Client Switch', { fills: solid('#26262A'), radius: 8, padX: 14, padY: 10, justify: 'SPACE_BETWEEN', align: 'CENTER' });
  place(backPwa, txt('↗ Open Client PWA (/*)', { size: 12, weight: 'semibold', color: COLORS.white }));
  place(left, backPwa, { fillW: true });
  place(split, left);

  // Right Panel (540px)
  const right = vFrame('Studio Form Panel', {
    w: 540,
    h: 620,
    fills: solid(COLORS.white),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    pad: 48,
    gap: 18,
    justify: 'CENTER',
  });
  buildRight(right);
  place(split, right);

  place(root, split);
  return root;
}

// Studio 06 — Admin Login
function buildStudioLogin() {
  return buildStudioAuthShell(
    'Studio 06 — Admin Login (1440×900)',
    'Church Admin Studio',
    'Sign in with your authorized leader account to manage Sunday operations, worship rosters, and community outreach.',
    (r) => {
      const topBar = hFrame('Top Bar', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(topBar, badge('ROLE-GATED ACCESS', COLORS.orangeSoft, COLORS.orange));
      place(topBar, badge('EN / 简体中文', COLORS.slate100, COLORS.slate700));
      place(r, topBar, { fillW: true });

      const hdr = vFrame('Header', { gap: 4 });
      place(hdr, txt('Studio Sign In 后台登录', { size: 26, weight: 'black', color: COLORS.slate900 }));
      place(hdr, txt('Authorized admins, editors, worship leaders & ushers only.', { size: 13, color: COLORS.slate500 }));
      place(r, hdr, { fillW: true });

      const fEmail = vFrame('Email', { gap: 6 });
      place(fEmail, txt('Leader Email Address', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
      place(fEmail, inputBox('pastor@powerstation.my'), { fillW: true });
      place(r, fEmail, { fillW: true });

      const fPass = vFrame('Password', { gap: 6 });
      place(fPass, txt('Password', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
      place(fPass, inputBox('••••••••••••', { trailing: 'Show' }), { fillW: true });
      place(r, fPass, { fillW: true });

      const forgot = hFrame('Forgot Row', { justify: 'MAX' });
      place(forgot, txt('Forgot password? 忘记密码？', { size: 12, weight: 'semibold', color: COLORS.orange }));
      place(r, forgot, { fillW: true });

      place(r, btn('Sign In to Studio', 'orange'), { fillW: true });

      const sec = hFrame('Security Note', { fills: solid(COLORS.bgLight), stroke: COLORS.slate200, radius: 8, padX: 14, padY: 10 });
      place(sec, txt('Need Studio access? Ask a Senior Admin to assign your role under /studio/overview.', { size: 11, color: COLORS.slate500, width: 416, lineHeight: 16 }));
      place(r, sec, { fillW: true });
    }
  );
}

// Studio 07 — Admin Forgot Password
function buildStudioForgotPassword() {
  return buildStudioAuthShell(
    'Studio 07 — Admin Forgot Password (1440×900)',
    'Account Recovery 找回密码',
    'Enter your registered leader email and we will send a secure one-time recovery link powered by Supabase Auth.',
    (r) => {
      const topBar = hFrame('Top Bar', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(topBar, txt('← Back to Studio Sign In', { size: 12, weight: 'bold', color: COLORS.orange }));
      place(topBar, badge('EN / 简体中文', COLORS.slate100, COLORS.slate700));
      place(r, topBar, { fillW: true });

      const hdr = vFrame('Header', { gap: 6 });
      place(hdr, txt('Reset Studio Password', { size: 26, weight: 'black', color: COLORS.slate900 }));
      place(hdr, txt('We will email a password reset link that redirects you back to /reset-password.', { size: 13, color: COLORS.slate500, width: 440, lineHeight: 20 }));
      place(r, hdr, { fillW: true });

      const fEmail = vFrame('Email', { gap: 6 });
      place(fEmail, txt('Registered Leader Email', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
      place(fEmail, inputBox('pastor@powerstation.my'), { fillW: true });
      place(r, fEmail, { fillW: true });

      place(r, btn('Send Recovery Link 发送重置链接', 'orange'), { fillW: true });

      const ok = vFrame('Success Preview', { fills: solid(COLORS.successSoft), stroke: COLORS.success, radius: 10, pad: 14, gap: 4 });
      place(ok, txt('✓ Recovery email dispatched', { size: 12, weight: 'bold', color: COLORS.success }));
      place(ok, txt('Check pastor@powerstation.my for your reset link. Link expires in 60 minutes.', { size: 11, color: COLORS.slate700, width: 416, lineHeight: 16 }));
      place(r, ok, { fillW: true });

      place(r, txt('Still locked out? Contact an Admin to verify your account status.', { size: 11, color: COLORS.slate400 }));
    }
  );
}

// PWA 08 — Client Sign Up (390 x 844)
function buildPwaSignUp() {
  return buildPwaAuthShell('PWA 08 — Client Sign Up (390×844)', '← Home', (c) => {
    const hero = vFrame('Brand Hero', {
      fills: linearGrad('#18181B', '#3B1808', false),
      radius: 18,
      pad: 18,
      gap: 6,
    });
    const br = hFrame('Logo Row', { gap: 10, align: 'CENTER' });
    const logo = hFrame('Logo', { w: 32, h: 32, fills: linearGrad(COLORS.orange, COLORS.goldLight), radius: 10, align: 'CENTER', justify: 'CENTER', primarySizing: 'FIXED', counterSizing: 'FIXED' });
    place(logo, txt('活', { size: 15, weight: 'black', color: COLORS.black }));
    place(br, logo);
    const bt = vFrame('Title', { gap: 1 });
    place(bt, txt('Power Station 活力站', { size: 14, weight: 'black', color: COLORS.white }));
    place(bt, txt('LCMS Balakong • Join Community', { size: 10, color: COLORS.slate400 }));
    place(br, bt);
    place(hero, br);
    place(hero, txt('Create Account 加入我们', { size: 20, weight: 'black', color: COLORS.white }));
    place(hero, txt('Register once for 1-tap Sunday RSVPs, QR Check-In Pass, and worship rosters.', {
      size: 11,
      color: COLORS.slate300,
      width: 314,
      lineHeight: 16,
    }));
    place(c, hero, { fillW: true });

    const form = card({ name: 'Sign Up Card', pad: 18, gap: 12 });
    const tabs = hFrame('Mode Switch', { fills: solid(COLORS.slate100), radius: 10, pad: 4, gap: 4 });
    const loginTab = hFrame('Login Tab', { padX: 12, padY: 7, align: 'CENTER', justify: 'CENTER' });
    place(loginTab, txt('Log In 登录', { size: 11, weight: 'semibold', color: COLORS.slate500 }));
    place(tabs, loginTab, { fillW: true });
    place(tabs, btn('Sign Up 注册', 'primary', true), { fillW: true });
    place(form, tabs, { fillW: true });

    const fUser = vFrame('Username', { gap: 4 });
    place(fUser, txt('Full Name / Username 用户名', { size: 11, weight: 'semibold', color: COLORS.slate700 }));
    place(fUser, inputBox('e.g. Emily Tan'), { fillW: true });
    place(form, fUser, { fillW: true });

    const fEmail = vFrame('Email', { gap: 4 });
    const eTop = hFrame('Label Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(eTop, txt('Email Address 邮箱', { size: 11, weight: 'semibold', color: COLORS.slate700 }));
    place(eTop, txt('✓ Available', { size: 10, weight: 'bold', color: COLORS.success }));
    place(fEmail, eTop, { fillW: true });
    place(fEmail, inputBox('emily.tan@gmail.com'), { fillW: true });
    place(form, fEmail, { fillW: true });

    const fPass = vFrame('Password', { gap: 4 });
    place(fPass, txt('Password 密码', { size: 11, weight: 'semibold', color: COLORS.slate700 }));
    place(fPass, inputBox('Min. 8 characters', { trailing: 'Show' }), { fillW: true });
    place(form, fPass, { fillW: true });

    place(form, btn('Create Account 创建账号', 'orange'), { fillW: true });

    const note = hFrame('Approval Note', { fills: solid(COLORS.warningSoft), radius: 8, padX: 10, padY: 8 });
    place(note, txt('Accounts require quick leader approval before first sign-in.', { size: 10, color: COLORS.gold, width: 292, lineHeight: 14 }));
    place(form, note, { fillW: true });
    place(c, form, { fillW: true });

    const loginRow = hFrame('Login Link', { justify: 'CENTER' });
    place(loginRow, txt('Already have an account? Log in →', { size: 12, weight: 'semibold', color: COLORS.orange }));
    place(c, loginRow, { fillW: true });
  });
}

// Studio 08 — Admin / Leader Sign Up (1440 x 900)
function buildStudioSignUp() {
  return buildStudioAuthShell(
    'Studio 08 — Leader Sign Up (1440×900)',
    'Request Leader Access 申请同工账号',
    'Create a Power Station account and request ministry permissions for Worship Planning, QR Check-In, or Content CMS.',
    (r) => {
      const topBar = hFrame('Top Bar', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(topBar, txt('← Back to Studio Sign In', { size: 12, weight: 'bold', color: COLORS.orange }));
      place(topBar, badge('EN / 简体中文', COLORS.slate100, COLORS.slate700));
      place(r, topBar, { fillW: true });

      const hdr = vFrame('Header', { gap: 4 });
      place(hdr, txt('Leader Sign Up 同工注册', { size: 24, weight: 'black', color: COLORS.slate900 }));
      place(hdr, txt('New accounts start pending until a Senior Admin approves your role.', { size: 12, color: COLORS.slate500 }));
      place(r, hdr, { fillW: true });

      const fUser = vFrame('Username', { gap: 5 });
      place(fUser, txt('Full Name / Username', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
      place(fUser, inputBox('e.g. Joshua Lim'), { fillW: true });
      place(r, fUser, { fillW: true });

      const fEmail = vFrame('Email', { gap: 5 });
      const eTop = hFrame('Label Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(eTop, txt('Leader Email Address', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
      place(eTop, txt('✓ Email available', { size: 11, weight: 'bold', color: COLORS.success }));
      place(fEmail, eTop, { fillW: true });
      place(fEmail, inputBox('joshua.lim@powerstation.my'), { fillW: true });
      place(r, fEmail, { fillW: true });

      const twoCol = hFrame('Pass & Role Row', { gap: 12 });
      const fPass = vFrame('Password', { gap: 5 });
      place(fPass, txt('Password', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
      place(fPass, inputBox('••••••••••••', { trailing: 'Show' }), { fillW: true });
      place(twoCol, fPass, { fillW: true });

      const fRole = vFrame('Ministry Role', { gap: 5 });
      place(fRole, txt('Requested Role', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
      place(fRole, inputBox('Worship Leader', { trailing: '▾' }), { fillW: true });
      place(twoCol, fRole, { fillW: true });
      place(r, twoCol, { fillW: true });

      place(r, btn('Request Studio Account 申请账号', 'orange'), { fillW: true });

      const note = hFrame('Pending Banner', { fills: solid(COLORS.warningSoft), stroke: COLORS.gold, radius: 8, padX: 12, padY: 10 });
      place(note, txt('Pending Approval: An Admin will review your request under /studio/overview and email you once activated.', { size: 11, color: COLORS.gold, width: 416, lineHeight: 16 }));
      place(r, note, { fillW: true });
    }
  );
}

// ---------------------------------------------------------------------------
// Main Message Handler
// ---------------------------------------------------------------------------
figma.ui.onmessage = async (msg) => {
  if (msg.type !== 'generate') return;
  try {
    figma.ui.postMessage({ type: 'progress', text: 'Loading Inter fonts...' });
    await loadFonts();

    if (msg.createStyles) {
      figma.ui.postMessage({ type: 'progress', text: 'Registering Paint & Text Styles...' });
      await registerStyles();
    }

    const screenMap = {
      designSystem: { page: '00 — Design System', build: () => [buildDesignSystem()] },
      clientPwa: {
        page: '01 — Client Mode PWA (390×844)',
        build: () => [
          buildPwaHome(),
          buildPwaEvents(),
          buildPwaTeaching(),
          buildPwaGallery(),
          buildPwaConnect(),
        ],
      },
      clientAuth: {
        page: '01B — Client Auth (390×844)',
        build: () => [buildPwaLogin(), buildPwaForgotPassword()],
      },
      studioOverview: { page: '02A — Studio: Overview', build: () => [buildStudioOverview()] },
      studioWorship: { page: '02B — Studio: Worship', build: () => [buildStudioWorship()] },
      studioScanner: { page: '02C — Studio: QR Scanner', build: () => [buildStudioScanner()] },
      studioCms: { page: '02D — Studio: Content CMS', build: () => [buildStudioCms()] },
      studioCrm: { page: '02E — Studio: CRM & Push', build: () => [buildStudioCrm()] },
      studioAuth: {
        page: '02F — Studio Auth (1440×900)',
        build: () => [buildStudioLogin(), buildStudioForgotPassword()],
      },
      signUp: {
        page: '03 — Sign Up (Client + Studio)',
        build: () => [buildPwaSignUp(), buildStudioSignUp()],
      },
    };

    const created = [];
    let firstPage = null;

    if (msg.separatePages) {
      for (const key of msg.screens) {
        const def = screenMap[key];
        if (!def) continue;
        figma.ui.postMessage({ type: 'progress', text: 'Generating ' + def.page + '...' });
        const targetPage = figma.createPage();
        targetPage.name = def.page;
        if (!firstPage) firstPage = targetPage;
        const nodes = def.build();
        let localX = 0;
        for (const node of nodes) {
          node.x = localX;
          node.y = 0;
          targetPage.appendChild(node);
          created.push(node);
          localX += node.width + 80;
        }
      }
      if (firstPage) {
        await figma.setCurrentPageAsync(firstPage);
        figma.viewport.scrollAndZoomIntoView(firstPage.children);
      }
    } else {
      // Single-page layout (Figma Free friendly): clean labeled rows
      const targetPage = figma.currentPage;
      const rows = [
        { title: '00 — DESIGN SYSTEM & ARCHITECTURE', keys: ['designSystem'] },
        { title: '01 — CLIENT MODE PWA (/* • 390×844)', keys: ['clientPwa', 'clientAuth'] },
        { title: '02 — CHURCH ADMIN STUDIO (/studio/* • 1440×900)', keys: ['studioOverview', 'studioWorship', 'studioScanner', 'studioCms', 'studioCrm'] },
        { title: '03 — AUTH & SIGN UP (CLIENT PWA & STUDIO)', keys: ['studioAuth', 'signUp'] },
      ];

      let cursorY = 0;
      for (const row of rows) {
        const activeKeys = row.keys.filter((k) => msg.screens.includes(k));
        if (activeKeys.length === 0) continue;

        const heading = txt(row.title, { size: 32, weight: 'black', color: COLORS.orange });
        heading.x = 0;
        heading.y = cursorY;
        targetPage.appendChild(heading);
        created.push(heading);
        cursorY += 64;

        let cursorX = 0;
        let rowMaxH = 0;
        for (const key of activeKeys) {
          const def = screenMap[key];
          if (!def) continue;
          figma.ui.postMessage({ type: 'progress', text: 'Generating ' + def.page + '...' });
          const nodes = def.build();
          for (const node of nodes) {
            node.x = cursorX;
            node.y = cursorY;
            targetPage.appendChild(node);
            created.push(node);
            cursorX += node.width + 80;
            if (node.height > rowMaxH) rowMaxH = node.height;
          }
        }
        cursorY += rowMaxH + 160;
      }

      if (created.length > 0) {
        figma.viewport.scrollAndZoomIntoView(created);
      }
    }

    figma.ui.postMessage({ type: 'done', text: 'Generated ' + created.length + ' frame(s) for Power Station (活力站)!' });
    figma.notify('Power Station (活力站) UI generated (' + created.length + ' frames)');
  } catch (err) {
    figma.ui.postMessage({ type: 'error', text: err && err.message ? err.message : String(err) });
    figma.notify('Error: ' + (err && err.message ? err.message : String(err)), { error: true });
  }
};

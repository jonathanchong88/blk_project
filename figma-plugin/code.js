// Power Station (BLK Project) — Figma UI Generator Plugin
// Generates native Figma Auto Layout screens, Paint Styles, and Text Styles.

figma.showUI(__html__, { width: 340, height: 600, themeColors: false });

// ---------------------------------------------------------------------------
// Design Tokens
// ---------------------------------------------------------------------------
const COLORS = {
  // Brand
  brandOrange: '#FE5708',
  brandOrangeDark: '#E04600',
  brandGold: '#B87D00',
  brandGoldLight: '#F5C842',
  brandAmber: '#F0A500',
  brandBlue: '#007BFF',
  brandBlueSoft: '#E3F2FD',
  brandBlueDark: '#1565C0',

  // Neutrals
  black: '#0A0A0A',
  charcoal: '#1A1A1A',
  charcoalLight: '#26262A',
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

  // Semantic
  danger: '#FF4757',
  dangerSoft: '#FFE8EA',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warningSoft: '#FEF3C7',
};

// ---------------------------------------------------------------------------
// Font Loading (with safe fallback)
// ---------------------------------------------------------------------------
const FONTS = {
  regular: { family: 'Inter', style: 'Regular' },
  medium: { family: 'Inter', style: 'Medium' },
  semibold: { family: 'Inter', style: 'Semi Bold' },
  bold: { family: 'Inter', style: 'Bold' },
  black: { family: 'Inter', style: 'Black' },
};

async function loadFonts() {
  const candidates = [
    ['regular', { family: 'Inter', style: 'Regular' }],
    ['medium', { family: 'Inter', style: 'Medium' }],
    ['semibold', { family: 'Inter', style: 'Semi Bold' }],
    ['bold', { family: 'Inter', style: 'Bold' }],
    ['black', { family: 'Inter', style: 'Black' }],
  ];

  // Always ensure Inter Regular is loaded first
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  for (const [key, font] of candidates) {
    try {
      await figma.loadFontAsync(font);
      FONTS[key] = font;
    } catch (_e) {
      // Fallback to Bold or Regular if a weight is unavailable
      if (key === 'black' || key === 'semibold') {
        try {
          await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
          FONTS[key] = { family: 'Inter', style: 'Bold' };
        } catch (_e2) {
          FONTS[key] = { family: 'Inter', style: 'Regular' };
        }
      } else {
        FONTS[key] = { family: 'Inter', style: 'Regular' };
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Paint & Effect Helpers
// ---------------------------------------------------------------------------
function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

function solid(hex, opacity = 1) {
  return [{ type: 'SOLID', color: hexToRgb(hex), opacity }];
}

function linearGrad(hex1, hex2, vertical = false) {
  return [{
    type: 'GRADIENT_LINEAR',
    gradientTransform: vertical
      ? [[0, 1, 0], [-1, 0, 1]]
      : [[1, 0, 0], [0, 1, 0]],
    gradientStops: [
      { position: 0, color: Object.assign({}, hexToRgb(hex1), { a: 1 }) },
      { position: 1, color: Object.assign({}, hexToRgb(hex2), { a: 1 }) },
    ],
  }];
}

function dropShadow(y = 4, blur = 16, opacity = 0.08) {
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

// ---------------------------------------------------------------------------
// Layout & Node Helpers
// ---------------------------------------------------------------------------
function makeFrame(name, opts = {}) {
  const f = figma.createFrame();
  f.name = name;
  f.fills = opts.fills !== undefined ? opts.fills : [];
  if (opts.layout) {
    f.layoutMode = opts.layout; // 'VERTICAL' | 'HORIZONTAL'
    f.primaryAxisSizingMode = opts.primarySizing || 'AUTO';
    f.counterAxisSizingMode = opts.counterSizing || 'AUTO';
    if (opts.gap !== undefined) f.itemSpacing = opts.gap;
    if (opts.pad !== undefined) {
      f.paddingTop = opts.pad;
      f.paddingBottom = opts.pad;
      f.paddingLeft = opts.pad;
      f.paddingRight = opts.pad;
    }
    if (opts.padX !== undefined) {
      f.paddingLeft = opts.padX;
      f.paddingRight = opts.padX;
    }
    if (opts.padY !== undefined) {
      f.paddingTop = opts.padY;
      f.paddingBottom = opts.padY;
    }
    if (opts.padTop !== undefined) f.paddingTop = opts.padTop;
    if (opts.padBottom !== undefined) f.paddingBottom = opts.padBottom;
    if (opts.padLeft !== undefined) f.paddingLeft = opts.padLeft;
    if (opts.padRight !== undefined) f.paddingRight = opts.padRight;
    if (opts.align) f.counterAxisAlignItems = opts.align;
    if (opts.justify) f.primaryAxisAlignItems = opts.justify;
    if (opts.wrap) f.layoutWrap = 'WRAP';
  }
  if (opts.w !== undefined && opts.h !== undefined) {
    f.resize(opts.w, opts.h);
  } else if (opts.w !== undefined) {
    f.resize(opts.w, f.height);
  } else if (opts.h !== undefined) {
    f.resize(f.width, opts.h);
  }
  if (opts.radius !== undefined) f.cornerRadius = opts.radius;
  if (opts.stroke) {
    f.strokes = solid(opts.stroke, opts.strokeOpacity !== undefined ? opts.strokeOpacity : 1);
    f.strokeWeight = opts.strokeWeight || 1;
  }
  if (opts.effects) f.effects = opts.effects;
  if (opts.clips !== undefined) f.clipsContent = opts.clips;
  return f;
}

function vFrame(name, opts = {}) {
  return makeFrame(name, Object.assign({ layout: 'VERTICAL' }, opts));
}

function hFrame(name, opts = {}) {
  return makeFrame(name, Object.assign({ layout: 'HORIZONTAL' }, opts));
}

function place(parent, child, opts = {}) {
  parent.appendChild(child);
  if (opts.fillW) child.layoutSizingHorizontal = 'FILL';
  if (opts.fillH) child.layoutSizingVertical = 'FILL';
  if (opts.hugW) child.layoutSizingHorizontal = 'HUG';
  if (opts.hugH) child.layoutSizingVertical = 'HUG';
  return child;
}

function txt(content, opts = {}) {
  const t = figma.createText();
  const weight = opts.weight || 'regular';
  t.fontName = FONTS[weight] || FONTS.regular;
  t.fontSize = opts.size || 14;
  t.characters = String(content);
  t.fills = solid(opts.color || COLORS.slate900, opts.opacity !== undefined ? opts.opacity : 1);
  if (opts.align) t.textAlignHorizontal = opts.align;
  if (opts.lineHeight) t.lineHeight = { value: opts.lineHeight, unit: 'PIXELS' };
  if (opts.letterSpacing) t.letterSpacing = { value: opts.letterSpacing, unit: 'PERCENT' };
  if (opts.uppercase) t.textCase = 'UPPER';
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

// ---------------------------------------------------------------------------
// Reusable UI Components
// ---------------------------------------------------------------------------
function makeBadge(label, bgHex, textHex) {
  const b = hFrame('Badge / ' + label, {
    fills: solid(bgHex),
    radius: 999,
    padX: 10,
    padY: 4,
    align: 'CENTER',
  });
  place(b, txt(label, { size: 11, weight: 'bold', color: textHex }));
  return b;
}

function makeButton(label, variant = 'primary') {
  const styles = {
    primary: { fills: solid(COLORS.charcoal), color: COLORS.white },
    orange: { fills: solid(COLORS.brandOrange), color: COLORS.white },
    blue: { fills: solid(COLORS.brandBlue), color: COLORS.white },
    gold: { fills: linearGrad(COLORS.brandGold, COLORS.brandGoldLight), color: COLORS.black },
    secondary: { fills: solid(COLORS.white), color: COLORS.slate900, stroke: COLORS.slate200 },
    ghost: { fills: [], color: COLORS.slate700 },
  };
  const s = styles[variant] || styles.primary;
  const btn = hFrame('Button / ' + label, {
    fills: s.fills,
    stroke: s.stroke,
    radius: variant === 'gold' ? 999 : 8,
    padX: variant === 'gold' ? 28 : 18,
    padY: variant === 'gold' ? 14 : 10,
    align: 'CENTER',
    justify: 'CENTER',
  });
  place(btn, txt(label, {
    size: 13,
    weight: 'bold',
    color: s.color,
    uppercase: variant === 'gold',
    letterSpacing: variant === 'gold' ? 10 : 2,
  }));
  return btn;
}

function makeInput(placeholder, opts = {}) {
  const dark = !!opts.dark;
  const box = hFrame('Input / ' + placeholder, {
    fills: solid(dark ? '#18181B' : COLORS.white),
    stroke: dark ? '#3F3F46' : COLORS.slate300,
    radius: 8,
    padX: 14,
    padY: 11,
    align: 'CENTER',
    justify: 'SPACE_BETWEEN',
  });
  place(box, txt(placeholder, {
    size: 13,
    color: dark ? COLORS.slate400 : COLORS.slate500,
  }));
  if (opts.trailing) {
    place(box, txt(opts.trailing, { size: 12, color: COLORS.slate400 }));
  }
  return box;
}

function makeMediaCover(height, c1, c2, tag, titleOverlay) {
  const cover = vFrame('Cover Image', {
    fills: linearGrad(c1, c2, false),
    h: height,
    primarySizing: 'FIXED',
    pad: 14,
    justify: 'SPACE_BETWEEN',
    clips: true,
  });
  const topRow = hFrame('Tag Row', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
  if (tag) {
    place(topRow, makeBadge(tag, COLORS.black, COLORS.white));
  }
  place(cover, topRow, { fillW: true });
  if (titleOverlay) {
    place(cover, txt(titleOverlay, { size: 11, weight: 'semibold', color: COLORS.white, opacity: 0.75 }));
  }
  return cover;
}

function makeCard(opts = {}) {
  return vFrame(opts.name || 'Card', {
    fills: solid(opts.dark ? '#141416' : COLORS.white),
    stroke: opts.stroke || (opts.dark ? '#27272A' : COLORS.slate200),
    radius: opts.radius !== undefined ? opts.radius : 12,
    effects: opts.dark ? [] : dropShadow(4, 16, 0.06),
    clips: true,
    gap: opts.gap || 0,
    pad: opts.pad,
  });
}

// ---------------------------------------------------------------------------
// App Shell (Sidebar + TopBar + Content + Footer)
// ---------------------------------------------------------------------------
function buildAppShell(frameName, activeNav, buildMainContent) {
  const root = hFrame(frameName, {
    w: 1440,
    fills: solid(COLORS.bgLight),
    primarySizing: 'FIXED',
    counterSizing: 'AUTO',
  });

  // Sidebar (250px fixed)
  const sidebar = vFrame('Sidebar', {
    w: 250,
    fills: solid(COLORS.charcoal),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
    padX: 16,
    padY: 28,
    gap: 24,
  });

  const brandBlock = vFrame('Brand Header', { gap: 4, padBottom: 16 });
  place(brandBlock, txt('POWER STATION', { size: 20, weight: 'black', color: COLORS.white, letterSpacing: 2 }));
  place(brandBlock, txt('(LCMS Balakong)', { size: 12, weight: 'medium', color: COLORS.slate400 }));
  place(sidebar, brandBlock, { fillW: true });
  place(sidebar, rect('Divider', 218, 1, solid(COLORS.white, 0.1)), { fillW: true });

  const mainLinks = ['Home', 'Events', 'Salvation', 'Activities', 'News', 'Users', 'Commitments'];
  const worshipLinks = ['Songs', 'Worship Band', 'Schedule'];

  const navList = vFrame('Navigation', { gap: 4 });
  for (const label of mainLinks) {
    const isActive = label === activeNav;
    const item = hFrame('Nav / ' + label, {
      fills: isActive ? solid(COLORS.brandOrange) : [],
      radius: 8,
      padX: 14,
      padY: 10,
      align: 'CENTER',
    });
    place(item, txt(label, {
      size: 14,
      weight: isActive ? 'bold' : 'medium',
      color: isActive ? COLORS.white : COLORS.slate400,
    }));
    place(navList, item, { fillW: true });
  }

  const sectionLbl = vFrame('Section / Worship', { padTop: 18, padLeft: 14, padBottom: 6 });
  place(sectionLbl, txt('WORSHIP', { size: 11, weight: 'bold', color: COLORS.slate500, letterSpacing: 8 }));
  place(navList, sectionLbl, { fillW: true });

  for (const label of worshipLinks) {
    const isActive = label === activeNav;
    const item = hFrame('Nav / ' + label, {
      fills: isActive ? solid(COLORS.brandOrange) : [],
      radius: 8,
      padX: 14,
      padY: 10,
      align: 'CENTER',
    });
    place(item, txt(label, {
      size: 14,
      weight: isActive ? 'bold' : 'medium',
      color: isActive ? COLORS.white : COLORS.slate400,
    }));
    place(navList, item, { fillW: true });
  }

  place(sidebar, navList, { fillW: true });
  place(root, sidebar, { fillH: true });

  // App Body (1190px)
  const body = vFrame('App Body', {
    w: 1190,
    fills: solid(COLORS.bgLight),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
  });

  // TopBar
  const topbar = hFrame('TopBar', {
    fills: solid(COLORS.white),
    padX: 32,
    padY: 14,
    justify: 'SPACE_BETWEEN',
    align: 'CENTER',
    stroke: COLORS.slate200,
  });
  place(topbar, txt('Power Station • Community Portal', { size: 13, weight: 'semibold', color: COLORS.slate500 }));

  const topActions = hFrame('TopBar Actions', { gap: 12, align: 'CENTER' });
  const langPill = hFrame('Language Select', {
    fills: solid(COLORS.white),
    stroke: COLORS.slate300,
    radius: 6,
    padX: 12,
    padY: 6,
    gap: 6,
    align: 'CENTER',
  });
  place(langPill, txt('English  ▾', { size: 12, weight: 'medium', color: COLORS.slate700 }));
  place(topActions, langPill);

  const profileChip = hFrame('Profile Link', {
    fills: solid(COLORS.slate100),
    radius: 6,
    padX: 12,
    padY: 7,
    gap: 8,
    align: 'CENTER',
  });
  place(profileChip, circle('Avatar', 20, solid(COLORS.brandOrange)));
  place(profileChip, txt('Profile', { size: 13, weight: 'semibold', color: COLORS.slate900 }));
  place(topActions, profileChip);

  place(topActions, txt('Logout', { size: 13, weight: 'semibold', color: COLORS.danger }));
  place(topbar, topActions);
  place(body, topbar, { fillW: true });

  // Main Content slot
  const main = vFrame('Main Content', {
    padX: 40,
    padY: 32,
    gap: 32,
  });
  buildMainContent(main, body);
  place(body, main, { fillW: true });

  // Footer
  const footer = hFrame('Footer', {
    fills: solid(COLORS.charcoal),
    padX: 40,
    padY: 24,
    justify: 'SPACE_BETWEEN',
    align: 'CENTER',
  });
  place(footer, txt('Power Station (LCMS Balakong) — Community, Worship & Events', {
    size: 13,
    weight: 'medium',
    color: COLORS.slate400,
  }));
  place(footer, txt('© 2026 BLK Project • Built with Love', {
    size: 12,
    color: COLORS.slate500,
  }));
  place(body, footer, { fillW: true });

  place(root, body);
  return root;
}

// ---------------------------------------------------------------------------
// Local Figma Styles Registration
// ---------------------------------------------------------------------------
async function registerFigmaStyles() {
  const existingPaints = new Set((await figma.getLocalPaintStylesAsync()).map(s => s.name));
  const paintDefs = [
    ['Brand/Power Orange', COLORS.brandOrange],
    ['Brand/Salvation Gold', COLORS.brandGold],
    ['Brand/Salvation Gold Light', COLORS.brandGoldLight],
    ['Brand/Schedule Blue', COLORS.brandBlue],
    ['Neutral/Black', COLORS.black],
    ['Neutral/Sidebar Charcoal', COLORS.charcoal],
    ['Neutral/Text Primary', COLORS.slate900],
    ['Neutral/Text Secondary', COLORS.slate500],
    ['Neutral/Border', COLORS.slate200],
    ['Neutral/Background', COLORS.bgLight],
    ['Neutral/White', COLORS.white],
    ['Semantic/Danger', COLORS.danger],
    ['Semantic/Success', COLORS.success],
  ];
  for (const [name, hex] of paintDefs) {
    if (existingPaints.has(name)) continue;
    const style = figma.createPaintStyle();
    style.name = name;
    style.paints = solid(hex);
  }

  const existingTexts = new Set((await figma.getLocalTextStylesAsync()).map(s => s.name));
  const textDefs = [
    ['Display/Hero', 48, 'black', 56],
    ['Heading/H1', 32, 'bold', 40],
    ['Heading/H2', 24, 'bold', 32],
    ['Heading/H3', 18, 'semibold', 26],
    ['Body/Regular', 14, 'regular', 22],
    ['Body/Small', 12, 'regular', 18],
    ['Label/Uppercase', 11, 'bold', 16],
  ];
  for (const [name, size, weight, lh] of textDefs) {
    if (existingTexts.has(name)) continue;
    const style = figma.createTextStyle();
    style.name = name;
    style.fontName = FONTS[weight] || FONTS.regular;
    style.fontSize = size;
    style.lineHeight = { value: lh, unit: 'PIXELS' };
  }
}

// ---------------------------------------------------------------------------
// Screen 0: Design System & Tokens
// ---------------------------------------------------------------------------
function buildDesignSystem() {
  const frame = vFrame('00 — Design System & Tokens', {
    w: 1440,
    fills: solid(COLORS.white),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
    pad: 56,
    gap: 48,
  });

  // Title
  const hdr = vFrame('Header', { gap: 8 });
  place(hdr, makeBadge('DESIGN SYSTEM v1.0', COLORS.brandOrange, COLORS.white));
  place(hdr, txt('Power Station (BLK Project) UI Kit', { size: 36, weight: 'black', color: COLORS.slate900 }));
  place(hdr, txt('Foundational color tokens, typography scale, and reusable interface components for LCMS Balakong.', {
    size: 15,
    color: COLORS.slate500,
  }));
  place(frame, hdr, { fillW: true });

  // Colors
  const colorSec = vFrame('Colors Section', { gap: 16 });
  place(colorSec, txt('01. Color Palette', { size: 20, weight: 'bold', color: COLORS.slate900 }));
  const swatchesRow = hFrame('Swatches', { gap: 16, wrap: true });
  const swatches = [
    ['Power Orange', COLORS.brandOrange],
    ['Salvation Gold', COLORS.brandGold],
    ['Gold Highlight', COLORS.brandGoldLight],
    ['Schedule Blue', COLORS.brandBlue],
    ['Sidebar Charcoal', COLORS.charcoal],
    ['Salvation Black', COLORS.black],
    ['Surface Light', COLORS.bgLight],
    ['Border Gray', COLORS.slate200],
    ['Danger Red', COLORS.danger],
    ['Success Green', COLORS.success],
  ];
  for (const [name, hex] of swatches) {
    const sw = makeCard({ name: 'Swatch / ' + name, radius: 10 });
    sw.resize(120, 120);
    place(sw, rect('Fill', 120, 72, solid(hex)), { fillW: true });
    const meta = vFrame('Meta', { padX: 10, padY: 8, gap: 2 });
    place(meta, txt(name, { size: 11, weight: 'bold', color: COLORS.slate900 }));
    place(meta, txt(hex, { size: 11, color: COLORS.slate500 }));
    place(sw, meta, { fillW: true });
    place(swatchesRow, sw);
  }
  place(colorSec, swatchesRow, { fillW: true });
  place(frame, colorSec, { fillW: true });

  // Typography
  const typoSec = vFrame('Typography Section', { gap: 14 });
  place(typoSec, txt('02. Typography (Inter)', { size: 20, weight: 'bold', color: COLORS.slate900 }));
  const typoBox = makeCard({ name: 'Type Scale', pad: 24, gap: 16 });
  const samples = [
    ['Display Hero — 48px Black', 48, 'black', 'Welcome to Power Station'],
    ['Heading 1 — 32px Bold', 32, 'bold', 'Upcoming Community Events'],
    ['Heading 2 — 22px Bold', 22, 'bold', 'Worship Schedule & Service Planner'],
    ['Heading 3 — 16px Semi Bold', 16, 'semibold', 'Sunday Celebration Service — LCMS Balakong'],
    ['Body Regular — 14px Regular', 14, 'regular', 'Stay connected with our community. Discover upcoming events, worship setlists, and local activities.'],
    ['Caption / Eyebrow — 11px Bold', 11, 'bold', 'WORSHIP MINISTRY • UPDATED DEC 2026'],
  ];
  for (const [meta, size, weight, sample] of samples) {
    const row = hFrame('Type Row', { gap: 24, align: 'CENTER' });
    const labelCol = vFrame('Meta', { w: 220, counterSizing: 'FIXED' });
    place(labelCol, txt(meta, { size: 12, weight: 'medium', color: COLORS.slate500 }));
    place(row, labelCol);
    place(row, txt(sample, { size, weight, color: COLORS.slate900 }));
    place(typoBox, row, { fillW: true });
  }
  place(typoSec, typoBox, { fillW: true });
  place(frame, typoSec, { fillW: true });

  // Components
  const compSec = vFrame('Components Section', { gap: 16 });
  place(compSec, txt('03. Core Components', { size: 20, weight: 'bold', color: COLORS.slate900 }));

  const compGrid = hFrame('Component Grid', { gap: 24 });
  const btnCard = makeCard({ name: 'Buttons & Badges', pad: 24, gap: 16 });
  place(btnCard, txt('Buttons', { size: 14, weight: 'bold' }));
  const btnRow = hFrame('Button Row', { gap: 10, wrap: true });
  place(btnRow, makeButton('Primary Action', 'primary'));
  place(btnRow, makeButton('Orange CTA', 'orange'));
  place(btnRow, makeButton('Plan Service', 'blue'));
  place(btnRow, makeButton('Salvation CTA', 'gold'));
  place(btnRow, makeButton('Secondary', 'secondary'));
  place(btnCard, btnRow, { fillW: true });

  place(btnCard, txt('Status & Role Badges', { size: 14, weight: 'bold' }));
  const badgeRow = hFrame('Badge Row', { gap: 8, wrap: true });
  place(badgeRow, makeBadge('NEW', COLORS.danger, COLORS.white));
  place(badgeRow, makeBadge('Worship Leader', COLORS.brandBlueSoft, COLORS.brandBlueDark));
  place(badgeRow, makeBadge('Acoustic Guitar', COLORS.warningSoft, COLORS.brandGold));
  place(badgeRow, makeBadge('Approved', COLORS.successSoft, COLORS.success));
  place(badgeRow, makeBadge('Admin', COLORS.charcoal, COLORS.white));
  place(btnCard, badgeRow, { fillW: true });
  place(compGrid, btnCard, { fillW: true });

  const inputCard = makeCard({ name: 'Form Inputs', pad: 24, gap: 14 });
  place(inputCard, txt('Inputs & Selectors', { size: 14, weight: 'bold' }));
  place(inputCard, makeInput('Search events / 搜索活动', { trailing: '⌕' }), { fillW: true });
  place(inputCard, makeInput('Email address (e.g. member@powerstation.my)'), { fillW: true });
  place(inputCard, makeInput('Sort by: Latest', { trailing: '▾' }), { fillW: true });
  place(compGrid, inputCard, { fillW: true });

  place(compSec, compGrid, { fillW: true });
  place(frame, compSec, { fillW: true });
  return frame;
}

// ---------------------------------------------------------------------------
// Screen 1: Home Dashboard
// ---------------------------------------------------------------------------
function buildHomeScreen() {
  return buildAppShell('01 — Home Dashboard', 'Home', (main) => {
    // Hero Banner
    const hero = vFrame('Hero Banner', {
      fills: linearGrad('#141418', '#2A1810', false),
      radius: 16,
      padX: 48,
      padY: 48,
      gap: 12,
      effects: dropShadow(8, 24, 0.14),
    });
    place(hero, makeBadge('POWER STATION • LCMS BALAKONG', COLORS.brandOrange, COLORS.white));
    place(hero, txt('Welcome Home to Our Community', { size: 38, weight: 'black', color: COLORS.white }));
    place(hero, txt('Stay connected with upcoming church events, weekly worship setlists, community news, and life-changing gatherings.', {
      size: 15,
      color: COLORS.slate300,
      width: 680,
      lineHeight: 24,
    }));
    const heroCtas = hFrame('Hero CTAs', { gap: 12, padTop: 8 });
    place(heroCtas, makeButton('Explore Events', 'orange'));
    place(heroCtas, makeButton('Know About Salvation', 'gold'));
    place(hero, heroCtas);
    place(main, hero, { fillW: true });

    // Dashboard Widgets (2 columns)
    const widgets = hFrame('Dashboard Widgets', { gap: 20 });

    // Widget 1: My Schedule
    const schedWidget = makeCard({ name: 'Widget / My Schedule', pad: 24, gap: 16 });
    const schedTop = hFrame('Header', { gap: 10, align: 'CENTER', justify: 'SPACE_BETWEEN' });
    const schedTitle = hFrame('Title', { gap: 8, align: 'CENTER' });
    place(schedTitle, rect('Accent', 4, 22, solid(COLORS.brandBlue), 2));
    place(schedTitle, txt('My Upcoming Schedule', { size: 17, weight: 'bold' }));
    place(schedTop, schedTitle);
    place(schedTop, txt('View all →', { size: 12, weight: 'semibold', color: COLORS.brandBlue }));
    place(schedWidget, schedTop, { fillW: true });

    const assignments = [
      ['Sunday Celebration Service', 'Dec 6, 2026 • 10:00 AM', 'Worship Leader'],
      ['Youth Prayer & Worship Night', 'Dec 11, 2026 • 8:00 PM', 'Acoustic Guitar'],
      ['Christmas Eve Candlelight', 'Dec 24, 2026 • 7:30 PM', 'Vocalist'],
    ];
    for (const [ev, dt, role] of assignments) {
      const row = hFrame('Assignment Row', {
        justify: 'SPACE_BETWEEN',
        align: 'CENTER',
        padY: 8,
      });
      const left = vFrame('Info', { gap: 2 });
      place(left, txt(ev, { size: 14, weight: 'semibold' }));
      place(left, txt(dt, { size: 12, color: COLORS.slate500 }));
      place(row, left);
      place(row, makeBadge(role, COLORS.brandBlueSoft, COLORS.brandBlueDark));
      place(schedWidget, row, { fillW: true });
    }
    place(widgets, schedWidget, { fillW: true });

    // Widget 2: Admin Salvation Stats
    const statWidget = makeCard({ name: 'Widget / Salvation Decisions', pad: 24, gap: 12 });
    const statHdr = hFrame('Header', { gap: 8, align: 'CENTER' });
    place(statHdr, rect('Accent', 4, 22, solid(COLORS.brandOrange), 2));
    place(statHdr, txt('Salvation Decisions', { size: 17, weight: 'bold', color: COLORS.brandOrange }));
    place(statWidget, statHdr, { fillW: true });
    place(statWidget, txt('24', { size: 52, weight: 'black', color: COLORS.slate900 }));
    place(statWidget, txt('Total commitments recorded this quarter • Click to review & follow up', {
      size: 13,
      color: COLORS.slate500,
    }));
    const statFooter = hFrame('Stat Footer', { gap: 8, padTop: 6 });
    place(statFooter, makeBadge('+5 this month', COLORS.successSoft, COLORS.success));
    place(statFooter, makeBadge('Admin View', COLORS.slate100, COLORS.slate700));
    place(statWidget, statFooter);
    place(widgets, statWidget, { fillW: true });

    place(main, widgets, { fillW: true });

    // Section helper
    const addSectionHeader = (title, action) => {
      const sh = hFrame('Section Header / ' + title, { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      place(sh, txt(title, { size: 22, weight: 'bold', color: COLORS.slate900 }));
      place(sh, makeButton(action || 'View All', 'secondary'));
      place(main, sh, { fillW: true });
    };

    // Upcoming Events Row
    addSectionHeader('Upcoming Events');
    const evRow = hFrame('Events Carousel', { gap: 20 });
    const sampleEvents = [
      ['Sunday Celebration Service', 'Dec 6, 2026 • Main Sanctuary', '18 Likes', '#1E3A5F', '#0F172A'],
      ['Christmas Caroling Outreach', 'Dec 13, 2026 • Balakong Town', '32 Likes', '#7C2D12', '#431407'],
      ['New Year Watchnight Service', 'Dec 31, 2026 • Main Hall', '45 Likes', '#312E81', '#1E1B4B'],
    ];
    for (const [title, meta, likes, c1, c2] of sampleEvents) {
      const card = makeCard({ name: 'Event Card / ' + title });
      place(card, makeMediaCover(150, c1, c2, 'UPCOMING', 'Event Cover Photo'), { fillW: true });
      const cb = vFrame('Content', { pad: 16, gap: 8 });
      place(cb, txt(title, { size: 16, weight: 'bold' }));
      place(cb, txt(meta, { size: 12, color: COLORS.slate500 }));
      const foot = hFrame('Footer', { justify: 'SPACE_BETWEEN', align: 'CENTER', padTop: 4 });
      place(foot, txt('♥ ' + likes, { size: 12, weight: 'semibold', color: COLORS.danger }));
      place(foot, txt('Details →', { size: 12, weight: 'semibold', color: COLORS.brandOrange }));
      place(cb, foot, { fillW: true });
      place(card, cb, { fillW: true });
      place(evRow, card, { fillW: true });
    }
    place(main, evRow, { fillW: true });

    // Latest News Row
    addSectionHeader('Latest News');
    const newsRow = hFrame('News Carousel', { gap: 20 });
    const sampleNews = [
      ['December Food Bank Drive', 'Dec 1 — Dec 20, 2026', '#065F46', '#064E3B'],
      ['Baptism Class Registration Open', 'Dec 5 — Dec 18, 2026', '#1E40AF', '#1E3A8A'],
      ['Youth Camp 2027 Early Bird', 'Dec 10 — Jan 15, 2027', '#9A3412', '#7C2D12'],
    ];
    for (const [title, range, c1, c2] of sampleNews) {
      const card = makeCard({ name: 'News Card / ' + title });
      place(card, makeMediaCover(130, c1, c2, 'NEWS', 'Announcement Visual'), { fillW: true });
      const cb = vFrame('Content', { pad: 16, gap: 6 });
      place(cb, txt(title, { size: 15, weight: 'bold' }));
      place(cb, txt(range, { size: 12, color: COLORS.slate500 }));
      place(card, cb, { fillW: true });
      place(newsRow, card, { fillW: true });
    }
    place(main, newsRow, { fillW: true });

    // New Songs Row
    addSectionHeader('New Worship Songs');
    const songsRow = hFrame('Songs Carousel', { gap: 20 });
    const sampleSongs = [
      ['Goodness of God', 'Bethel Music • English', true, '#4C1D95', '#2E1065'],
      ['恩典之路 (The Path of Grace)', 'Stream of Praise • Chinese', true, '#831843', '#500724'],
      ['Build My Life', 'Housefires • English', false, '#0F766E', '#134E4A'],
    ];
    for (const [title, meta, isNew, c1, c2] of sampleSongs) {
      const card = makeCard({ name: 'Song Card / ' + title });
      place(card, makeMediaCover(120, c1, c2, 'WORSHIP', 'Song Artwork'), { fillW: true });
      const cb = vFrame('Content', { pad: 16, gap: 6 });
      const tr = hFrame('Title Row', { gap: 8, align: 'CENTER' });
      place(tr, txt(title, { size: 15, weight: 'bold' }));
      if (isNew) place(tr, makeBadge('NEW', COLORS.danger, COLORS.white));
      place(cb, tr);
      place(cb, txt(meta, { size: 12, color: COLORS.slate500 }));
      place(card, cb, { fillW: true });
      place(songsRow, card, { fillW: true });
    }
    place(main, songsRow, { fillW: true });

    // Welcome Testimonials Section
    const welcome = vFrame('Welcome Section', {
      fills: solid(COLORS.white),
      stroke: COLORS.slate200,
      radius: 16,
      pad: 36,
      gap: 24,
      align: 'CENTER',
    });
    const wHdr = vFrame('Welcome Header', { gap: 8, align: 'CENTER' });
    place(wHdr, txt('Words of Welcome', { size: 26, weight: 'black', color: COLORS.slate900 }));
    place(wHdr, rect('Amber Divider', 56, 3, solid(COLORS.brandAmber), 99));
    place(wHdr, txt('Hear from our pastors and community leaders at LCMS Balakong.', {
      size: 14,
      color: COLORS.slate500,
    }));
    place(welcome, wHdr);

    const wGrid = hFrame('Testimonial Grid', { gap: 20 });
    const testimonials = [
      ['Ps. Daniel Tan', 'Senior Pastor', '"No matter where you are in life, there is a place for you here. Welcome home to Power Station."', false],
      ['Rachel Lim', 'Worship Director', '"Worship is more than music—it is our community lifting one voice in gratitude and hope every week."', true],
      ['Jonathan Chong', 'Youth & Community', '"We believe in growing together through authentic fellowship, service, and joyful gatherings."', false],
    ];
    for (const [author, role, quote, isCenter] of testimonials) {
      const tc = makeCard({
        name: 'Testimonial / ' + author,
        pad: 24,
        gap: 14,
        stroke: isCenter ? COLORS.brandAmber : COLORS.slate200,
      });
      tc.counterAxisAlignItems = 'CENTER';
      place(tc, circle('Avatar', 56, isCenter ? solid(COLORS.brandOrange) : solid(COLORS.charcoal)));
      place(tc, txt(quote, { size: 13, color: COLORS.slate700, align: 'CENTER', lineHeight: 21, width: 280 }));
      const foot = vFrame('Author', { gap: 2, align: 'CENTER' });
      place(foot, txt(author, { size: 14, weight: 'bold', color: COLORS.slate900 }));
      place(foot, txt(role, { size: 12, color: COLORS.brandAmber, weight: 'semibold' }));
      place(tc, foot);
      place(wGrid, tc, { fillW: true });
    }
    place(welcome, wGrid, { fillW: true });
    place(main, welcome, { fillW: true });
  });
}

// ---------------------------------------------------------------------------
// Screen 2: Events
// ---------------------------------------------------------------------------
function buildEventsScreen() {
  return buildAppShell('02 — Events', 'Events', (main) => {
    const hdr = hFrame('Events Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const titleCol = vFrame('Title', { gap: 4 });
    place(titleCol, txt('Upcoming Events', { size: 28, weight: 'black' }));
    place(titleCol, txt('Discover gatherings, outreach, and special services at Power Station.', { size: 14, color: COLORS.slate500 }));
    place(hdr, titleCol);
    const actions = hFrame('Actions', { gap: 10 });
    place(actions, makeButton('Past Events', 'secondary'));
    place(actions, makeButton('+ Create Event', 'orange'));
    place(hdr, actions);
    place(main, hdr, { fillW: true });

    // Search + Sort Toolbar
    const bar = hFrame('Toolbar', { gap: 12, align: 'CENTER' });
    place(bar, makeInput('Search events / 搜索活动', { trailing: '⌕' }), { fillW: true });
    place(bar, makeButton('Sorting ↑', 'secondary'));
    place(main, bar, { fillW: true });

    // Month Group
    const addMonth = (monthLabel, items) => {
      const sec = vFrame('Month / ' + monthLabel, { gap: 16 });
      const mh = hFrame('Month Header', { gap: 12, align: 'CENTER' });
      place(mh, txt(monthLabel.toUpperCase(), { size: 13, weight: 'bold', color: COLORS.slate500, letterSpacing: 8 }));
      place(sec, mh, { fillW: true });
      place(sec, rect('Line', 1110, 1, solid(COLORS.slate200)), { fillW: true });

      const grid = hFrame('Events Grid', { gap: 20 });
      for (const [title, date, loc, likes, c1, c2] of items) {
        const card = makeCard({ name: 'Event / ' + title });
        place(card, makeMediaCover(165, c1, c2, date, loc), { fillW: true });
        const cb = vFrame('Body', { pad: 18, gap: 8 });
        place(cb, txt(title, { size: 16, weight: 'bold' }));
        place(cb, txt(date + ' • ' + loc, { size: 12, color: COLORS.slate500 }));
        place(cb, txt('Join us for a meaningful time of worship, fellowship, and community connection.', {
          size: 13,
          color: COLORS.slate600,
          width: 310,
          lineHeight: 20,
        }));
        const foot = hFrame('Card Footer', { justify: 'SPACE_BETWEEN', align: 'CENTER', padTop: 6 });
        place(foot, txt('♥ ' + likes, { size: 13, weight: 'semibold', color: COLORS.danger }));
        place(foot, makeBadge('View Details', COLORS.slate100, COLORS.slate900));
        place(cb, foot, { fillW: true });
        place(card, cb, { fillW: true });
        place(grid, card, { fillW: true });
      }
      place(sec, grid, { fillW: true });
      place(main, sec, { fillW: true });
    };

    addMonth('December 2026', [
      ['Sunday Celebration Service', 'Dec 6, 2026', 'Main Sanctuary', 18, '#1E3A5F', '#0F172A'],
      ['Youth Prayer & Worship Night', 'Dec 11, 2026', 'Youth Hall', 27, '#581C87', '#3B0764'],
      ['Christmas Eve Candlelight', 'Dec 24, 2026', 'Main Sanctuary', 64, '#7C2D12', '#431407'],
    ]);

    addMonth('January 2027', [
      ['New Year Thanksgiving Service', 'Jan 3, 2027', 'Main Sanctuary', 41, '#065F46', '#064E3B'],
      ['Community Family Picnic', 'Jan 16, 2027', 'Balakong Park', 22, '#0369A1', '#0C4A6E'],
      ['Leadership Vision Retreat', 'Jan 23, 2027', 'Conference Room', 15, '#3730A3', '#1E1B4B'],
    ]);
  });
}

// ---------------------------------------------------------------------------
// Screen 3: News & Announcements
// ---------------------------------------------------------------------------
function buildNewsScreen() {
  return buildAppShell('03 — News & Announcements', 'News', (main) => {
    const hdr = hFrame('News Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const titleCol = vFrame('Title', { gap: 4 });
    place(titleCol, txt('News & Announcements', { size: 28, weight: 'black' }));
    place(titleCol, txt('Stay informed with church notices, community drives, and ministry updates.', { size: 14, color: COLORS.slate500 }));
    place(hdr, titleCol);
    const actions = hFrame('Actions', { gap: 10 });
    place(actions, makeButton('Past News', 'secondary'));
    place(actions, makeButton('+ Create News', 'orange'));
    place(hdr, actions);
    place(main, hdr, { fillW: true });

    // Search + Sort by Date / Name
    const bar = hFrame('Toolbar', { gap: 10, align: 'CENTER' });
    place(bar, makeInput('Search news & announcements...', { trailing: '⌕' }), { fillW: true });
    place(bar, makeButton('Date ↓', 'blue'));
    place(bar, makeButton('Name', 'secondary'));
    place(main, bar, { fillW: true });

    const rows = [
      [
        ['December Food Bank Drive', 'Dec 1 — Dec 20, 2026', 'Help us bless 100 local families in Balakong with essential groceries this Christmas season.', '#065F46', '#064E3B'],
        ['Baptism Class Registration', 'Dec 5 — Dec 18, 2026', 'Taking the next step in your faith? Sign up for our 3-week baptism preparation class.', '#1E40AF', '#1E3A8A'],
        ['Youth Camp 2027 Early Bird', 'Dec 10 — Jan 15, 2027', 'Early bird pricing is now open for all students aged 13–22. Reserve your spot today.', '#9A3412', '#7C2D12'],
      ],
      [
        ['Sunday Parking Advisory', 'Dec 6 — Dec 27, 2026', 'Additional shuttle vans will operate from the east lot starting at 9:15 AM every Sunday.', '#334155', '#0F172A'],
        ['Choir & Band Auditions', 'Jan 4 — Jan 18, 2027', 'Passionate about worship? Join our vocalists, musicians, and AV production volunteers.', '#6B21A8', '#3B0764'],
        ['Annual General Meeting Notice', 'Jan 24, 2027', 'Members are invited to attend the 2027 AGM immediately following the Sunday service.', '#B45309', '#78350F'],
      ],
    ];

    for (let r = 0; r < rows.length; r++) {
      const grid = hFrame('News Row ' + (r + 1), { gap: 20 });
      for (const [title, range, desc, c1, c2] of rows[r]) {
        const card = makeCard({ name: 'News / ' + title });
        place(card, makeMediaCover(150, c1, c2, 'ANNOUNCEMENT', range), { fillW: true });
        const cb = vFrame('Body', { pad: 18, gap: 8 });
        place(cb, makeBadge(range, COLORS.brandBlueSoft, COLORS.brandBlueDark));
        place(cb, txt(title, { size: 16, weight: 'bold' }));
        place(cb, txt(desc, { size: 13, color: COLORS.slate600, width: 310, lineHeight: 20 }));
        const foot = hFrame('Actions', { justify: 'SPACE_BETWEEN', align: 'CENTER', padTop: 6 });
        place(foot, txt('Read more →', { size: 12, weight: 'bold', color: COLORS.brandOrange }));
        place(foot, txt('Edit  •  Delete', { size: 11, color: COLORS.slate400 }));
        place(cb, foot, { fillW: true });
        place(card, cb, { fillW: true });
        place(grid, card, { fillW: true });
      }
      place(main, grid, { fillW: true });
    }
  });
}

// ---------------------------------------------------------------------------
// Screen 4A: Worship Songs
// ---------------------------------------------------------------------------
function buildWorshipSongsScreen() {
  return buildAppShell('04A — Worship Songs', 'Songs', (main) => {
    const hdr = hFrame('Songs Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const titleCol = vFrame('Title', { gap: 4 });
    place(titleCol, txt('Worship Songs Library', { size: 28, weight: 'black' }));
    place(titleCol, txt('Browse chord charts, lyrics, keys, and multilingual worship repertoire.', { size: 14, color: COLORS.slate500 }));
    place(hdr, titleCol);
    place(hdr, makeButton('+ Add Song', 'orange'));
    place(main, hdr, { fillW: true });

    const bar = hFrame('Toolbar', { gap: 12, align: 'CENTER' });
    place(bar, makeInput('Search songs or authors...', { trailing: '⌕' }), { fillW: true });
    place(bar, makeInput('Sort: Latest', { trailing: '▾' }));
    place(main, bar, { fillW: true });

    const songRows = [
      [
        ['Goodness of God', 'Bethel Music', 'English', 'Key: A', true, '#4C1D95', '#2E1065'],
        ['恩典之路 (Path of Grace)', 'Stream of Praise', 'Chinese', 'Key: G', true, '#831843', '#500724'],
        ['Way Maker', 'Sinach', 'English', 'Key: E', false, '#0F766E', '#134E4A'],
      ],
      [
        ['Build My Life', 'Housefires', 'English', 'Key: G', false, '#1D4ED8', '#1E3A8A'],
        ['活出愛 (Live Out Love)', 'Stream of Praise', 'Chinese', 'Key: D', true, '#B45309', '#78350F'],
        ['Gratitude', 'Brandon Lake', 'English', 'Key: B', false, '#374151', '#111827'],
      ],
    ];

    for (let i = 0; i < songRows.length; i++) {
      const grid = hFrame('Song Row ' + (i + 1), { gap: 20 });
      for (const [title, author, lang, keyTag, isNew, c1, c2] of songRows[i]) {
        const card = makeCard({ name: 'Song / ' + title });
        place(card, makeMediaCover(130, c1, c2, keyTag, lang), { fillW: true });
        const cb = vFrame('Body', { pad: 16, gap: 8 });
        const tr = hFrame('Title Row', { gap: 8, align: 'CENTER' });
        place(tr, txt(title, { size: 15, weight: 'bold' }));
        if (isNew) place(tr, makeBadge('NEW', COLORS.danger, COLORS.white));
        place(cb, tr);
        place(cb, txt(author + ' • ' + lang, { size: 12, color: COLORS.slate500 }));
        place(card, cb, { fillW: true });
        place(grid, card, { fillW: true });
      }
      place(main, grid, { fillW: true });
    }
  });
}

// ---------------------------------------------------------------------------
// Screen 4B: Worship Band
// ---------------------------------------------------------------------------
function buildWorshipBandScreen() {
  return buildAppShell('04B — Worship Band', 'Worship Band', (main) => {
    const hdr = hFrame('Band Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const titleCol = vFrame('Title', { gap: 4 });
    place(titleCol, txt('Worship Band & Ministry Roles', { size: 28, weight: 'black' }));
    place(titleCol, txt('Manage musicians, vocalists, audio/visual crew, and role rosters.', { size: 14, color: COLORS.slate500 }));
    place(hdr, titleCol);

    const actions = hFrame('Actions', { gap: 10, align: 'CENTER' });
    const toggle = hFrame('View Toggle', { fills: solid(COLORS.slate200), radius: 8, pad: 4, gap: 4 });
    place(toggle, makeButton('Roles', 'primary'));
    place(toggle, makeButton('Members', 'ghost'));
    place(actions, toggle);
    place(actions, makeButton('+ Add Member', 'orange'));
    place(hdr, actions);
    place(main, hdr, { fillW: true });

    const roleRows = [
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

    for (let i = 0; i < roleRows.length; i++) {
      const row = hFrame('Roles Row ' + (i + 1), { gap: 20 });
      for (const [role, count, c1, c2] of roleRows[i]) {
        const card = makeCard({ name: 'Role / ' + role });
        place(card, makeMediaCover(140, c1, c2, count, role), { fillW: true });
        const cb = vFrame('Body', { pad: 16, gap: 6 });
        place(cb, txt(role, { size: 16, weight: 'bold' }));
        place(cb, txt('View roster & assign to upcoming services →', { size: 12, color: COLORS.slate500 }));
        place(card, cb, { fillW: true });
        place(row, card, { fillW: true });
      }
      place(main, row, { fillW: true });
    }
  });
}

// ---------------------------------------------------------------------------
// Screen 4C: Worship Schedule & Service Planner
// ---------------------------------------------------------------------------
function buildWorshipScheduleScreen() {
  return buildAppShell('04C — Worship Schedule & Planner', 'Schedule', (main) => {
    const hdr = hFrame('Schedule Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    const titleCol = vFrame('Title', { gap: 4 });
    place(titleCol, txt('Worship Schedule & Service Planner', { size: 28, weight: 'black' }));
    place(titleCol, txt('Assign band members, schedule rehearsals, and build Sunday setlists.', { size: 14, color: COLORS.slate500 }));
    place(hdr, titleCol);
    place(hdr, makeButton('+ Plan New Service', 'orange'));
    place(main, hdr, { fillW: true });

    const split = hFrame('Schedule Split', { gap: 24 });

    // Left: Upcoming Services Schedule
    const leftCol = vFrame('Upcoming Services', { gap: 16 });
    place(leftCol, txt('DECEMBER 2026', { size: 12, weight: 'bold', color: COLORS.slate500, letterSpacing: 8 }));

    const services = [
      ['Sunday Celebration Service', 'Dec 6, 2026 • 10:00 AM', [
        ['Worship Leader', 'Rachel Lim'],
        ['Keyboard', 'Grace Tan'],
        ['Acoustic Guitar', 'Jonathan Chong'],
        ['Drums', 'Marcus Lee'],
      ]],
      ['Youth Prayer & Worship Night', 'Dec 11, 2026 • 8:00 PM', [
        ['Worship Leader', 'David Ng'],
        ['Electric Guitar', 'Samuel Koh'],
        ['Bass', 'Esther Wong'],
      ]],
    ];

    for (const [title, dt, members] of services) {
      const card = makeCard({ name: 'Service / ' + title, pad: 20, gap: 14 });
      const top = hFrame('Top', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
      const info = vFrame('Info', { gap: 2 });
      place(info, txt(title, { size: 17, weight: 'bold' }));
      place(info, txt(dt, { size: 12, color: COLORS.slate500 }));
      place(top, info);
      place(top, makeButton('Open Planner', 'blue'));
      place(card, top, { fillW: true });

      const chips = hFrame('Team Roster', { gap: 8, wrap: true });
      for (const [role, person] of members) {
        place(chips, makeBadge(role + ': ' + person, COLORS.brandBlueSoft, COLORS.brandBlueDark));
      }
      place(card, chips, { fillW: true });
      place(leftCol, card, { fillW: true });
    }
    place(split, leftCol, { fillW: true });

    // Right: Active Service Planner Drawer/Card
    const planner = makeCard({ name: 'Service Planner Panel', pad: 24, gap: 18, stroke: COLORS.brandOrange });
    const pHdr = hFrame('Planner Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(pHdr, txt('Service Planner — Dec 6', { size: 18, weight: 'bold' }));
    place(pHdr, makeBadge('ACTIVE', COLORS.brandOrange, COLORS.white));
    place(planner, pHdr, { fillW: true });

    const metaRow = hFrame('Rehearsal & Leader', { gap: 12 });
    const f1 = vFrame('Rehearsal', { gap: 6 });
    place(f1, txt('Rehearsal Date & Time', { size: 12, weight: 'semibold', color: COLORS.slate600 }));
    place(f1, makeInput('Sat, Dec 5 • 4:00 PM'), { fillW: true });
    place(metaRow, f1, { fillW: true });

    const f2 = vFrame('Leader', { gap: 6 });
    place(f2, txt('Worship Leader', { size: 12, weight: 'semibold', color: COLORS.slate600 }));
    place(f2, makeInput('Rachel Lim', { trailing: '▾' }), { fillW: true });
    place(metaRow, f2, { fillW: true });
    place(planner, metaRow, { fillW: true });

    // Setlist
    const slHdr = hFrame('Setlist Header', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(slHdr, txt('Order of Worship / Setlist', { size: 14, weight: 'bold' }));
    place(slHdr, makeButton('+ Add Song', 'secondary'));
    place(planner, slHdr, { fillW: true });

    const setlist = [
      ['01', 'Goodness of God', 'Bethel Music', 'Key: A'],
      ['02', 'Way Maker', 'Sinach', 'Key: E'],
      ['03', '恩典之路 (Path of Grace)', 'Stream of Praise', 'Key: G'],
      ['04', 'Build My Life', 'Housefires', 'Key: G'],
    ];
    for (const [num, title, author, keyTag] of setlist) {
      const row = hFrame('Setlist / ' + title, {
        fills: solid(COLORS.bgLight),
        radius: 8,
        padX: 14,
        padY: 10,
        justify: 'SPACE_BETWEEN',
        align: 'CENTER',
      });
      const left = hFrame('Song Info', { gap: 12, align: 'CENTER' });
      place(left, txt(num, { size: 12, weight: 'black', color: COLORS.brandOrange }));
      const st = vFrame('Text', { gap: 2 });
      place(st, txt(title, { size: 13, weight: 'bold' }));
      place(st, txt(author, { size: 11, color: COLORS.slate500 }));
      place(left, st);
      place(row, left);
      place(row, makeBadge(keyTag, COLORS.warningSoft, COLORS.brandGold));
      place(planner, row, { fillW: true });
    }

    const saveRow = hFrame('Save Row', { justify: 'MAX', align: 'CENTER' });
    place(saveRow, makeButton('Save Service Plan', 'orange'));
    place(planner, saveRow, { fillW: true });
    place(split, planner, { fillW: true });

    place(main, split, { fillW: true });
  });
}

// ---------------------------------------------------------------------------
// Screen 5: Salvation Experience (Dark Gold Theme)
// ---------------------------------------------------------------------------
function buildSalvationScreen() {
  const root = vFrame('05 — Salvation Experience', {
    w: 1440,
    fills: solid(COLORS.black),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
    gap: 0,
  });

  // 1. Cinematic Hero
  const hero = vFrame('Salvation Hero', {
    fills: linearGrad('#1C1508', '#0A0A0A', true),
    padX: 120,
    padY: 110,
    gap: 24,
    align: 'CENTER',
  });
  place(hero, txt('A NEW BEGINNING WITH CHRIST', {
    size: 12,
    weight: 'bold',
    color: COLORS.brandGoldLight,
    letterSpacing: 25,
  }));
  place(hero, txt('SALVATION', {
    size: 88,
    weight: 'black',
    color: COLORS.white,
    letterSpacing: -3,
  }));
  place(hero, rect('Gold Divider', 64, 3, linearGrad(COLORS.brandGold, COLORS.brandGoldLight), 99));
  place(hero, txt('Discover the love of God, the hope found in Jesus, and how you can begin a new life today.', {
    size: 18,
    color: COLORS.slate300,
    align: 'CENTER',
    width: 620,
    lineHeight: 30,
  }));
  place(hero, makeButton('Make a Commitment', 'gold'));
  place(root, hero, { fillW: true });

  // 2. Teaching Steps (4 cards)
  const teaching = vFrame('Salvation Teaching', {
    padX: 120,
    padY: 64,
    gap: 28,
    align: 'CENTER',
  });
  place(teaching, txt('THE GOSPEL JOURNEY', { size: 12, weight: 'bold', color: COLORS.brandGold, letterSpacing: 20 }));
  place(teaching, txt('Four Truths That Change Everything', { size: 32, weight: 'black', color: COLORS.white }));

  const stepsRow = hFrame('Teaching Steps', { gap: 20 });
  const steps = [
    ['01', 'God Loves You', 'You were created with purpose and unconditional love by a heavenly Father who knows you by name.'],
    ['02', 'Our Separation', 'Sin and brokenness separate us from God, leaving a void that nothing in this world can truly satisfy.'],
    ['03', 'Jesus Made a Way', 'Jesus gave His life on the cross and rose again so we could be forgiven, restored, and made new.'],
    ['04', 'Respond in Faith', 'Salvation is a free gift—simply believe in Jesus, turn to Him, and invite Him to lead your life.'],
  ];
  for (const [num, title, desc] of steps) {
    const card = makeCard({ name: 'Step ' + num, dark: true, pad: 24, gap: 12 });
    place(card, txt(num, { size: 28, weight: 'black', color: COLORS.brandGoldLight }));
    place(card, txt(title, { size: 17, weight: 'bold', color: COLORS.white }));
    place(card, txt(desc, { size: 13, color: COLORS.slate400, width: 230, lineHeight: 21 }));
    place(stepsRow, card, { fillW: true });
  }
  place(teaching, stepsRow, { fillW: true });
  place(root, teaching, { fillW: true });

  // 3. FAQ Accordion
  const faq = vFrame('Salvation FAQ', {
    padX: 280,
    padY: 48,
    gap: 16,
    align: 'CENTER',
  });
  place(faq, txt('Frequently Asked Questions', { size: 28, weight: 'black', color: COLORS.white }));
  const faqs = [
    ['Do I need to have my whole life figured out first?', 'Not at all. God invites you to come just as you are—faith is a journey of growing with Him and with a caring church family.', true],
    ['What happens after I pray the prayer of commitment?', '', false],
    ['Can someone from Power Station pray with me?', '', false],
  ];
  for (const [q, a, open] of faqs) {
    const item = makeCard({ name: 'FAQ Item', dark: true, pad: 20, gap: 10, stroke: open ? COLORS.brandGold : '#27272A' });
    const qRow = hFrame('Question', { justify: 'SPACE_BETWEEN', align: 'CENTER' });
    place(qRow, txt(q, { size: 15, weight: 'bold', color: COLORS.white }));
    place(qRow, txt(open ? '−' : '+', { size: 18, weight: 'bold', color: COLORS.brandGoldLight }));
    place(item, qRow, { fillW: true });
    if (open) {
      place(item, txt(a, { size: 13, color: COLORS.slate400, width: 820, lineHeight: 21 }));
    }
    place(faq, item, { fillW: true });
  }
  place(root, faq, { fillW: true });

  // 4. Commitment Form
  const formWrap = vFrame('Commitment Section', {
    padX: 360,
    padY: 64,
    align: 'CENTER',
  });
  const formCard = makeCard({ name: 'Salvation Commitment Form', dark: true, pad: 40, gap: 18, stroke: COLORS.brandGold });
  place(formCard, txt('TAKE YOUR NEXT STEP', { size: 11, weight: 'bold', color: COLORS.brandGoldLight, letterSpacing: 20 }));
  place(formCard, txt('I Decided to Follow Jesus', { size: 28, weight: 'black', color: COLORS.white }));
  place(formCard, txt('Share your decision with us so our pastors can celebrate with you, pray for you, and send a welcome Bible guide.', {
    size: 13,
    color: COLORS.slate400,
    width: 620,
    lineHeight: 21,
  }));
  place(formCard, makeInput('Full Name', { dark: true }), { fillW: true });
  const twoCol = hFrame('Contact Row', { gap: 14 });
  place(twoCol, makeInput('Email Address', { dark: true }), { fillW: true });
  place(twoCol, makeInput('Phone / WhatsApp Number', { dark: true }), { fillW: true });
  place(formCard, twoCol, { fillW: true });
  place(formCard, makeInput('Prayer request or questions (optional)...', { dark: true }), { fillW: true });
  const submitRow = hFrame('Submit Row', { padTop: 8 });
  place(submitRow, makeButton('Submit My Commitment', 'gold'));
  place(formCard, submitRow);
  place(formWrap, formCard, { fillW: true });
  place(root, formWrap, { fillW: true });

  return root;
}

// ---------------------------------------------------------------------------
// Screen 6: Auth (Login & Sign Up Split Cards)
// ---------------------------------------------------------------------------
function buildAuthScreen(isLogin) {
  const name = isLogin ? '06A — Auth (Login)' : '06B — Auth (Sign Up)';
  const root = vFrame(name, {
    w: 1440,
    h: 900,
    fills: linearGrad('#111114', '#1F1B18', false),
    primarySizing: 'FIXED',
    counterSizing: 'FIXED',
    align: 'CENTER',
    justify: 'CENTER',
  });

  const splitCard = hFrame('Auth Split Card', {
    w: 960,
    fills: solid(COLORS.white),
    radius: 20,
    clips: true,
    effects: dropShadow(20, 48, 0.35),
    primarySizing: 'FIXED',
    counterSizing: 'AUTO',
  });

  // Left Presentation Panel
  const left = vFrame('Presentation Panel', {
    w: 440,
    fills: linearGrad('#1A1A1F', '#2E160B', true),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
    pad: 48,
    gap: 20,
    justify: 'CENTER',
  });
  place(left, makeBadge('POWER STATION • LCMS BALAKONG', COLORS.brandOrange, COLORS.white));
  place(left, txt(isLogin ? 'Welcome Back' : 'Join Us Today', { size: 38, weight: 'black', color: COLORS.white }));
  place(left, txt(
    isLogin
      ? 'Sign in to discover upcoming events, view your worship schedule, and stay connected with our church community.'
      : 'Create your account to unlock community events, worship resources, and ministry tools. New accounts are reviewed by leaders.',
    { size: 14, color: COLORS.slate300, width: 344, lineHeight: 23 }
  ));
  place(splitCard, left, { fillH: true });

  // Right Form Panel
  const right = vFrame('Form Panel', {
    w: 520,
    fills: solid(COLORS.white),
    primarySizing: 'AUTO',
    counterSizing: 'FIXED',
    pad: 48,
    gap: 18,
    justify: 'CENTER',
  });
  const fHdr = vFrame('Header', { gap: 4 });
  place(fHdr, txt(isLogin ? 'Login' : 'Create Account', { size: 28, weight: 'black', color: COLORS.slate900 }));
  place(fHdr, txt(isLogin ? 'Please enter your details to continue.' : 'Fill in your details to get started.', {
    size: 13,
    color: COLORS.slate500,
  }));
  place(right, fHdr, { fillW: true });

  if (!isLogin) {
    const gUser = vFrame('Field / Username', { gap: 6 });
    place(gUser, txt('Username', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
    place(gUser, makeInput('Enter your username'), { fillW: true });
    place(right, gUser, { fillW: true });
  }

  const gEmail = vFrame('Field / Email', { gap: 6 });
  place(gEmail, txt('Email Address', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
  place(gEmail, makeInput('you@example.com'), { fillW: true });
  place(right, gEmail, { fillW: true });

  const gPass = vFrame('Field / Password', { gap: 6 });
  place(gPass, txt('Password', { size: 12, weight: 'semibold', color: COLORS.slate700 }));
  place(gPass, makeInput('••••••••••••', { trailing: 'Show' }), { fillW: true });
  place(right, gPass, { fillW: true });

  if (isLogin) {
    const forgotRow = hFrame('Forgot Row', { justify: 'MAX' });
    place(forgotRow, txt('Forgot password?', { size: 12, weight: 'semibold', color: COLORS.brandOrange }));
    place(right, forgotRow, { fillW: true });
  }

  const cta = makeButton(isLogin ? 'Sign In' : 'Create Account', 'orange');
  place(right, cta, { fillW: true });

  const switchRow = hFrame('Switch Mode', { justify: 'CENTER', gap: 6, padTop: 6 });
  place(switchRow, txt(isLogin ? "Don't have an account?" : 'Already have an account?', { size: 13, color: COLORS.slate500 }));
  place(switchRow, txt(isLogin ? 'Sign up' : 'Sign in', { size: 13, weight: 'bold', color: COLORS.brandOrange }));
  place(right, switchRow, { fillW: true });

  place(splitCard, right);
  place(root, splitCard);
  return root;
}

// ---------------------------------------------------------------------------
// Main Plugin Message Handler
// ---------------------------------------------------------------------------
figma.ui.onmessage = async (msg) => {
  if (msg.type !== 'generate') return;

  try {
    figma.ui.postMessage({ type: 'progress', text: 'Loading Inter fonts...' });
    await loadFonts();

    if (msg.createStyles) {
      figma.ui.postMessage({ type: 'progress', text: 'Registering Figma Paint & Text Styles...' });
      await registerFigmaStyles();
    }

    const screenMap = {
      designSystem: { page: '00 — Design System', build: () => [buildDesignSystem()] },
      home: { page: '01 — Home Dashboard', build: () => [buildHomeScreen()] },
      events: { page: '02 — Events', build: () => [buildEventsScreen()] },
      news: { page: '03 — News', build: () => [buildNewsScreen()] },
      worship: {
        page: '04 — Worship Suite',
        build: () => [
          buildWorshipSongsScreen(),
          buildWorshipBandScreen(),
          buildWorshipScheduleScreen(),
        ],
      },
      salvation: { page: '05 — Salvation', build: () => [buildSalvationScreen()] },
      auth: {
        page: '06 — Auth',
        build: () => [buildAuthScreen(true), buildAuthScreen(false)],
      },
    };

    const createdNodes = [];
    let firstTargetPage = null;
    let cursorX = 0;

    for (const key of msg.screens) {
      const def = screenMap[key];
      if (!def) continue;

      figma.ui.postMessage({ type: 'progress', text: 'Generating ' + def.page + '...' });

      let targetPage = figma.currentPage;
      if (msg.separatePages) {
        targetPage = figma.createPage();
        targetPage.name = def.page;
        if (!firstTargetPage) firstTargetPage = targetPage;
      }

      const nodes = def.build();
      let localX = msg.separatePages ? 0 : cursorX;

      for (const node of nodes) {
        node.x = localX;
        node.y = 0;
        targetPage.appendChild(node);
        createdNodes.push(node);
        localX += node.width + 120;
      }

      if (!msg.separatePages) {
        cursorX = localX + 80;
      }
    }

    if (msg.separatePages && firstTargetPage) {
      await figma.setCurrentPageAsync(firstTargetPage);
      figma.viewport.scrollAndZoomIntoView(firstTargetPage.children);
    } else if (createdNodes.length > 0) {
      figma.viewport.scrollAndZoomIntoView(createdNodes);
    }

    figma.ui.postMessage({
      type: 'done',
      text: 'Generated ' + createdNodes.length + ' frame(s) in Figma!',
    });
    figma.notify('Power Station UI generated (' + createdNodes.length + ' frames)');
  } catch (err) {
    figma.ui.postMessage({ type: 'error', text: err && err.message ? err.message : String(err) });
    figma.notify('Error generating UI: ' + (err && err.message ? err.message : String(err)), { error: true });
  }
};

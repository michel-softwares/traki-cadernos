// Livrinho de Receitas — Night-Kitchen inspired 3D binder recipe book generator & interactive editor.
// Generates an Ultra HD scrapbook-style PDF directly in the browser (using pdf-lib + Canvas),
// complete with leather-and-twine cover, Polaroid dish photos with washi tape, ingredient note cards,
// hand-drawn culinary stickers, and automatic 3D top index tabs (bookmarks) for every recipe.

import { PDFDocument } from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import { canvasToBlob } from './pdfdoc.js';
import { COVER_V } from './cover.js';
import * as store from './store.js';

const PAGE_W = 1240;
const PAGE_H = 1754;
const PDF_W = 595.28; // A4 pt
const PDF_H = 841.89;

export const COVER_COLORS = [
  { hex: '#7b4b32', name: 'Caramelo (Night Kitchen)' },
  { hex: '#5a3525', name: 'Chocolate' },
  { hex: '#6e2636', name: 'Vinho' },
  { hex: '#385745', name: 'Sálvia' },
  { hex: '#233b59', name: 'Azul Noite' },
  { hex: '#9b4a33', name: 'Terracota' },
];

export const PAPER_THEMES = [
  { key: 'cream', label: 'Creme', bg: '#f7f0df', accent: '#c9a66b' },
  { key: 'blush', label: 'Rosê', bg: '#f6e7e0', accent: '#c98276' },
  { key: 'sage', label: 'Menta', bg: '#eaf0e6', accent: '#6b9172' },
  { key: 'lined', label: 'Pautado', bg: '#f9f4e8', accent: '#9cb0c4' },
  { key: 'grid', label: 'Quadriculado', bg: '#faf6ec', accent: '#b7c4b4' },
];

export const STICKERS = [
  { id: 'tomato', label: 'Tomate', icon: '🍅' },
  { id: 'lemon', label: 'Limão', icon: '🍋' },
  { id: 'herbs', label: 'Ervas', icon: '🌿' },
  { id: 'garlic', label: 'Alho', icon: '🧄' },
  { id: 'pasta', label: 'Massa', icon: '🍝' },
  { id: 'egg', label: 'Ovos', icon: '🥚' },
  { id: 'cake', label: 'Bolo', icon: '🍰' },
  { id: 'coffee', label: 'Café', icon: '☕' },
  { id: 'pepper', label: 'Pimenta', icon: '🌶️' },
  { id: 'heart', label: 'Carinho', icon: '❤️' },
  { id: 'approved', label: 'Aprovado!', icon: '⭐' },
  { id: 'spice', label: 'Tempero', icon: '🧂' },
];

export function defaultRecipeBookData() {
  return {
    title: 'Nossas Receitas',
    subtitle: 'Feito com carinho para você',
    author: 'Cozinha da Casa',
    coverColor: '#7b4b32',
    recipes: [
      {
        id: 'r1',
        title: 'Frango ao Limão e Ervas',
        category: 'Almoço',
        time: '35 min',
        servings: '2 porções',
        paper: 'blush',
        photo: null,
        ingredients: '4 coxas ou filés de frango\n1 limão siciliano (suco e raspas)\n3 dentes de alho amassados\n2 colheres (sopa) de azeite\nRamos de tomilho e alecrim\nSal e pimenta-do-reino a gosto',
        steps:
          'Tempere o frango com sal, pimenta, alho, raspas de limão e metade do azeite. Deixe descansar 15 min.\nAqueça bem a frigideira e doure o frango dos dois lados até ficar bem corado.\nAbaixe o fogo, junte o suco de limão, as ervas frescas e um fio de manteiga.\nRegue o frango com o molho da frigideira por 5 minutos e sirva bem quentinho.',
        note: 'Fica perfeito acompanhado de arroz soltinho ou batatas rústicas!',
        stickers: ['lemon', 'herbs', 'garlic', 'heart'],
      },
      {
        id: 'r2',
        title: 'Massa ao Molho Rústico',
        category: 'Jantar',
        time: '25 min',
        servings: '2 porções',
        paper: 'cream',
        photo: null,
        ingredients: '250 g de massa fresca ou espaguete\n6 tomates maduros picados\n2 dentes de alho fatiados\nFolhas de manjericão fresco\n3 colheres (sopa) de azeite extravirgem\nQueijo parmesão ralado na hora',
        steps:
          'Cozinhe a massa em água abundante com sal até ficar al dente (reserve meia xícara da água do cozimento).\nDoure levemente o alho no azeite e adicione os tomates com uma pitada de sal.\nDeixe apurar em fogo médio por 10 minutos, amassando de leve os tomates.\nMisture a massa ao molho com um pouco da água reservada, finalize com manjericão e parmesão.',
        note: 'Segredo: desligue o fogo antes de colocar o manjericão para manter o aroma fresco.',
        stickers: ['tomato', 'pasta', 'herbs', 'approved'],
      },
    ],
  };
}

// ------------------------------------------------------------------ drawing helpers
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(ctx, text, maxW) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = cur + ' ' + words[i];
    if (ctx.measureText(test).width <= maxW) cur = test;
    else {
      lines.push(cur);
      cur = words[i];
    }
  }
  lines.push(cur);
  return lines;
}

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function drawWashiTape(ctx, x, y, w, h, angle, color = 'rgba(218, 92, 74, 0.72)', stripe = 'rgba(255,255,255,0.45)') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(40, 24, 14, 0.14)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = stripe;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = -w / 2 - h; i < w / 2 + h; i += 18) {
    ctx.moveTo(i, -h / 2);
    ctx.lineTo(i + h, h / 2);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  ctx.strokeStyle = stripe;
  ctx.lineWidth = 5;
  for (let i = -w / 2 - h; i < w / 2 + h; i += 20) {
    ctx.beginPath();
    ctx.moveTo(i, -h / 2);
    ctx.lineTo(i + h, h / 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawBinderHoles(ctx, side) {
  // Punch holes along the inner gutter edge (matching the 3D metallic binder rings!)
  const cx = side === 'left' ? PAGE_W - 44 : 44;
  const ys = [PAGE_H * 0.17, PAGE_H * 0.5, PAGE_H * 0.83];
  for (const cy of ys) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(72, 52, 36, 0.14)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#3b2b20';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

function drawPaperBg(ctx, themeKey, side) {
  const th = PAPER_THEMES.find((t) => t.key === themeKey) || PAPER_THEMES[0];
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Subtle warm radial paper light
  const g = ctx.createRadialGradient(PAGE_W * 0.5, PAGE_H * 0.42, 120, PAGE_W * 0.5, PAGE_H * 0.5, PAGE_H * 0.72);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  g.addColorStop(1, 'rgba(120, 88, 56, 0.08)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  if (themeKey === 'lined') {
    ctx.strokeStyle = 'rgba(130, 156, 182, 0.28)';
    ctx.lineWidth = 2;
    for (let y = 170; y < PAGE_H - 90; y += 52) {
      ctx.beginPath();
      ctx.moveTo(82, y);
      ctx.lineTo(PAGE_W - 82, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(205, 112, 104, 0.32)';
    ctx.beginPath();
    ctx.moveTo(132, 95);
    ctx.lineTo(132, PAGE_H - 85);
    ctx.stroke();
  } else if (themeKey === 'grid') {
    ctx.strokeStyle = 'rgba(145, 165, 145, 0.22)';
    ctx.lineWidth = 1.6;
    for (let x = 72; x < PAGE_W - 72; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 72);
      ctx.lineTo(x, PAGE_H - 72);
      ctx.stroke();
    }
    for (let y = 72; y < PAGE_H - 72; y += 44) {
      ctx.beginPath();
      ctx.moveTo(72, y);
      ctx.lineTo(PAGE_W - 72, y);
      ctx.stroke();
    }
  }

  // Subtle inner margin border
  ctx.strokeStyle = 'rgba(128, 98, 68, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, PAGE_W - 112, PAGE_H - 112);

  if (side) drawBinderHoles(ctx, side);
}

/** Draw a Night-Kitchen-style die-cut culinary sticker with crisp white border and soft shadow. */
function drawSticker(ctx, id, cx, cy, size = 128, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // Die-cut white sticker backing + drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(42, 26, 16, 0.22)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#fffdf8';
  if (id === 'approved') {
    roundRect(ctx, -size * 0.72, -size * 0.34, size * 1.44, size * 0.68, 16);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (id === 'approved') {
    roundRect(ctx, -size * 0.64, -size * 0.27, size * 1.28, size * 0.54, 11);
    ctx.strokeStyle = '#b93c2e';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#b93c2e';
    ctx.font = `800 ${Math.round(size * 0.2)}px "Folio Caps", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ APROVADO ★', 0, 2);
    ctx.restore();
    return;
  }

  // Soft tinted circle backdrop
  const tints = {
    tomato: '#fde8e4',
    lemon: '#fdf6d6',
    herbs: '#e6f2e4',
    garlic: '#f4eee6',
    pasta: '#fdf0d5',
    egg: '#f7f2e8',
    cake: '#fce8ef',
    coffee: '#efe5dc',
    pepper: '#fde6e2',
    heart: '#fce4e8',
    spice: '#ebf0f5',
  };
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = tints[id] || '#f6efe4';
  ctx.fill();

  const s = size * 0.42;
  if (id === 'tomato') {
    ctx.fillStyle = '#d93d2b';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.78, s * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.28, -s * 0.14, s * 0.22, s * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b7a3e';
    for (let a = -1.2; a <= 1.2; a += 0.6) {
      ctx.save();
      ctx.translate(0, -s * 0.5);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.12, s * 0.11, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (id === 'lemon') {
    ctx.fillStyle = '#f2c938';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9de';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d24c';
    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 4 + 0.08;
      const a1 = ((i + 1) * Math.PI) / 4 - 0.08;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, s * 0.56, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === 'herbs') {
    ctx.strokeStyle = '#3d6e3f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, s * 0.65);
    ctx.quadraticCurveTo(0, 0, s * 0.45, -s * 0.65);
    ctx.stroke();
    ctx.fillStyle = '#4e8a4b';
    const leaves = [
      [-0.25, 0.28, -0.7],
      [0.2, 0.24, 0.8],
      [-0.18, -0.1, -0.8],
      [0.25, -0.15, 0.7],
      [0.05, -0.48, 0.1],
    ];
    for (const [lx, ly, la] of leaves) {
      ctx.save();
      ctx.translate(lx * s, ly * s);
      ctx.rotate(la);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.2, s * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (id === 'heart') {
    ctx.fillStyle = '#cc3f52';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.68);
    ctx.bezierCurveTo(-s * 1.0, s * 0.05, -s * 0.85, -s * 0.78, 0, -s * 0.25);
    ctx.bezierCurveTo(s * 0.85, -s * 0.78, s * 1.0, s * 0.05, 0, s * 0.68);
    ctx.fill();
  } else if (id === 'pasta') {
    // Cute farfalle bow-tie pasta
    ctx.fillStyle = '#e7b95b';
    ctx.strokeStyle = '#c48d30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-s * 0.75, -s * 0.48);
    ctx.lineTo(0, -s * 0.14);
    ctx.lineTo(s * 0.75, -s * 0.48);
    ctx.lineTo(s * 0.75, s * 0.48);
    ctx.lineTo(0, s * 0.14);
    ctx.lineTo(-s * 0.75, s * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'cake') {
    ctx.fillStyle = '#f5d9a8';
    ctx.beginPath();
    ctx.moveTo(-s * 0.68, s * 0.48);
    ctx.lineTo(s * 0.68, s * 0.48);
    ctx.lineTo(s * 0.68, -s * 0.12);
    ctx.lineTo(-s * 0.68, s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e87e99';
    ctx.fillRect(-s * 0.68, s * 0.18, s * 1.36, s * 0.12);
    ctx.fillStyle = '#fff5f7';
    ctx.beginPath();
    ctx.moveTo(-s * 0.68, s * 0.08);
    ctx.lineTo(s * 0.68, -s * 0.12);
    ctx.lineTo(s * 0.2, -s * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d13448';
    ctx.beginPath();
    ctx.arc(s * 0.15, -s * 0.44, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'coffee') {
    ctx.fillStyle = '#6f432c';
    roundRect(ctx, -s * 0.55, -s * 0.2, s * 0.95, s * 0.78, 14);
    ctx.fill();
    ctx.strokeStyle = '#6f432c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(s * 0.42, s * 0.16, s * 0.22, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = '#b48a6b';
    ctx.lineWidth = 3.5;
    for (const dx of [-0.25, 0, 0.25]) {
      ctx.beginPath();
      ctx.moveTo(dx * s, -s * 0.32);
      ctx.quadraticCurveTo((dx + 0.1) * s, -s * 0.52, dx * s, -s * 0.72);
      ctx.stroke();
    }
  } else if (id === 'egg') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.76, s * 0.62, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2a829';
    ctx.beginPath();
    ctx.arc(s * 0.08, s * 0.04, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Crisp fallback icon badge for garlic / pepper / spice
    const entry = STICKERS.find((x) => x.id === id);
    ctx.font = `${Math.round(size * 0.46)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(entry ? entry.icon : '✨', 0, 4);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ pages
function renderCoverCanvas(data) {
  const c = document.createElement('canvas');
  c.width = PAGE_W;
  c.height = PAGE_H;
  const ctx = c.getContext('2d');
  const base = data.coverColor || '#7b4b32';

  // Warm leather-like cover backdrop
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const g = ctx.createRadialGradient(PAGE_W * 0.4, PAGE_H * 0.3, 100, PAGE_W * 0.5, PAGE_H * 0.5, PAGE_H * 0.85);
  g.addColorStop(0, 'rgba(255, 240, 220, 0.14)');
  g.addColorStop(1, 'rgba(18, 8, 4, 0.36)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Subtle weathered edge & stitched border
  ctx.strokeStyle = 'rgba(255, 238, 214, 0.28)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  roundRect(ctx, 42, 42, PAGE_W - 84, PAGE_H - 84, 24);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3 metallic binder grommets on left edge (Night Kitchen!)
  for (const frac of [0.18, 0.5, 0.82]) {
    const cy = PAGE_H * frac;
    ctx.save();
    ctx.fillStyle = '#c8c3b8';
    ctx.beginPath();
    ctx.arc(82, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2418';
    ctx.beginPath();
    ctx.arc(82, cy, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(82, cy, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Red & white diagonal baker's twine cord across upper-middle
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  ctx.strokeStyle = '#f8f2e8';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(0, PAGE_H * 0.26);
  ctx.lineTo(PAGE_W, PAGE_H * 0.45);
  ctx.stroke();
  ctx.strokeStyle = '#c43a2f';
  ctx.setLineDash([18, 18]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Hanging silver whisk charm on the twine
  ctx.save();
  ctx.translate(230, PAGE_H * 0.305);
  ctx.rotate(0.16);
  ctx.strokeStyle = '#dcd9d0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 96);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  for (const w of [14, 28, 42]) {
    ctx.beginPath();
    ctx.ellipse(0, 150, w, 58, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Metal clasp tab on right edge
  ctx.save();
  ctx.fillStyle = '#a9895b';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 14;
  roundRect(ctx, PAGE_W - 115, PAGE_H * 0.43, 130, 96, 18);
  ctx.fill();
  ctx.fillStyle = '#5c4327';
  ctx.beginPath();
  ctx.arc(PAGE_W - 62, PAGE_H * 0.43 + 48, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Riveted cream archival nameplate (bottom-left, Night Kitchen signature!)
  const px = 140;
  const py = PAGE_H * 0.67;
  const pw = PAGE_W - 280;
  const ph = 290;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#f5ebd6';
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(110, 78, 46, 0.35)';
  ctx.lineWidth = 3;
  roundRect(ctx, px + 14, py + 14, pw - 28, ph - 28, 8);
  ctx.stroke();

  // 4 brass rivets on nameplate
  for (const [rx, ry] of [
    [px + 34, py + 34],
    [px + pw - 34, py + 34],
    [px + 34, py + ph - 34],
    [px + pw - 34, py + ph - 34],
  ]) {
    ctx.fillStyle = '#b48a4e';
    ctx.beginPath();
    ctx.arc(rx, ry, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8cf9a';
    ctx.beginPath();
    ctx.arc(rx - 2, ry - 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Title & subtitle on nameplate
  ctx.fillStyle = '#2d1c12';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleText = (data.title || 'Nossas Receitas').toUpperCase();
  ctx.font = `700 62px "Folio Display", "Folio Serif", Georgia, serif`;
  const tLines = wrapLines(ctx, titleText, pw - 110).slice(0, 2);
  const ty0 = py + (tLines.length > 1 ? 102 : 126);
  tLines.forEach((ln, i) => ctx.fillText(ln, px + pw / 2, ty0 + i * 68));

  ctx.fillStyle = '#7c5338';
  ctx.font = `italic 400 34px "Folio Serif", Georgia, serif`;
  ctx.fillText(data.subtitle || 'Feito com carinho', px + pw / 2, py + ph - 62, pw - 110);

  return c;
}

function renderIndexPage(data) {
  const c = document.createElement('canvas');
  c.width = PAGE_W;
  c.height = PAGE_H;
  const ctx = c.getContext('2d');
  drawPaperBg(ctx, 'cream', 'right');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7d4d32';
  ctx.font = '600 26px "Folio Caps", Georgia, serif';
  ctx.fillText('LIVRINHO DE RECEITAS', PAGE_W / 2, 165);

  ctx.fillStyle = '#2c1d13';
  ctx.font = '700 66px "Folio Display", "Folio Serif", Georgia, serif';
  ctx.fillText(data.title || 'Nossas Receitas', PAGE_W / 2, 245, PAGE_W - 220);

  ctx.fillStyle = '#6e4c36';
  ctx.font = 'italic 400 34px "Folio Serif", Georgia, serif';
  ctx.fillText(data.subtitle || 'Feito com carinho', PAGE_W / 2, 315, PAGE_W - 240);

  // Decorative divider
  ctx.strokeStyle = 'rgba(138, 96, 62, 0.4)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(260, 368);
  ctx.lineTo(PAGE_W - 260, 368);
  ctx.stroke();

  // Numbered Recipe Index Card
  const cx = 135;
  const cy = 435;
  const cw = PAGE_W - 290;
  const ch = PAGE_H - 610;
  ctx.save();
  ctx.fillStyle = '#fffdf8';
  ctx.shadowColor = 'rgba(54, 34, 20, 0.12)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, cx, cy, cw, ch, 16);
  ctx.fill();
  ctx.restore();
  drawWashiTape(ctx, cx + cw / 2, cy, 220, 44, -0.02, 'rgba(196, 94, 72, 0.72)');

  ctx.textAlign = 'left';
  ctx.fillStyle = '#7d4d32';
  ctx.font = '700 28px "Folio Caps", Georgia, serif';
  ctx.fillText('ÍNDICE DE RECEITAS', cx + 52, cy + 78);

  let y = cy + 148;
  const list = data.recipes || [];
  list.slice(0, 14).forEach((r, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const pageNum = 3 + idx * 2;
    ctx.fillStyle = '#b94e38';
    ctx.font = '700 32px "Folio Caps", Georgia, serif';
    ctx.fillText(num, cx + 52, y);

    ctx.fillStyle = '#2b1d14';
    ctx.font = '600 32px "Folio Serif", Georgia, serif';
    ctx.fillText(r.title || 'Receita', cx + 122, y, cw - 290);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#7f6754';
    ctx.font = '500 26px "Folio Serif", Georgia, serif';
    ctx.fillText(`pág. ${pageNum}`, cx + cw - 52, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(150, 120, 92, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + 52, y + 24);
    ctx.lineTo(cx + cw - 52, y + 24);
    ctx.stroke();
    y += 72;
  });

  drawSticker(ctx, 'heart', PAGE_W - 185, PAGE_H - 180, 118, 0.14);
  drawSticker(ctx, 'herbs', 180, PAGE_H - 185, 115, -0.18);
  return c;
}

function renderKitchenGuidePage() {
  const c = document.createElement('canvas');
  c.width = PAGE_W;
  c.height = PAGE_H;
  const ctx = c.getContext('2d');
  drawPaperBg(ctx, 'lined', 'left');

  // Helpful measures card pinned on top
  const x = 150;
  const y = 160;
  const w = PAGE_W - 280;
  const h = 640;
  ctx.save();
  ctx.fillStyle = '#fffdf7';
  ctx.shadowColor = 'rgba(40, 26, 14, 0.13)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.restore();
  drawWashiTape(ctx, x + 130, y, 160, 40, -0.14, 'rgba(98, 138, 102, 0.72)');
  drawWashiTape(ctx, x + w - 130, y, 160, 40, 0.12, 'rgba(216, 166, 72, 0.72)');

  ctx.fillStyle = '#3c5942';
  ctx.font = '700 32px "Folio Caps", Georgia, serif';
  ctx.fillText('MEDIDAS RÁPIDAS DA COZINHA', x + 52, y + 86);

  const rows = [
    ['1 xícara (chá)', '240 ml'],
    ['1 colher (sopa)', '15 ml'],
    ['1 colher (chá)', '5 ml'],
    ['Forno baixo', '160°C – 180°C'],
    ['Forno médio', '180°C – 200°C'],
    ['Forno alto', '220°C – 240°C'],
    ['1 pitada de amor', 'Sempre a gosto ❤️'],
  ];
  let ry = y + 165;
  for (const [a, b] of rows) {
    ctx.fillStyle = '#2d1e15';
    ctx.font = '600 31px "Folio Serif", Georgia, serif';
    ctx.fillText(a, x + 56, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7d4d32';
    ctx.fillText(b, x + w - 56, ry);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(130, 105, 80, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x + 56, ry + 20);
    ctx.lineTo(x + w - 56, ry + 20);
    ctx.stroke();
    ry += 66;
  }

  // Open space for personal handwritten notes with Folio's pen/pencil
  ctx.fillStyle = '#7d4d32';
  ctx.font = 'italic 400 34px "Folio Serif", Georgia, serif';
  ctx.fillText('Anotações e favoritos da casa:', 165, 920);
  drawSticker(ctx, 'coffee', PAGE_W - 210, 1480, 126, -0.1);
  drawSticker(ctx, 'approved', 290, 1495, 130, 0.08);
  return c;
}

async function renderRecipeSpread(recipe, idx) {
  const num = String(idx + 1).padStart(2, '0');
  const photoImg = await loadImg(recipe.photo);
  const stickers = Array.isArray(recipe.stickers) ? recipe.stickers : [];

  // ---------------- LEFT PAGE: Photo + Ingredients ----------------
  const left = document.createElement('canvas');
  left.width = PAGE_W;
  left.height = PAGE_H;
  const lc = left.getContext('2d');
  drawPaperBg(lc, recipe.paper || 'cream', 'left');

  // Top recipe badge
  lc.save();
  roundRect(lc, 108, 102, 270, 56, 28);
  lc.fillStyle = '#2f2017';
  lc.fill();
  lc.fillStyle = '#f8ecd4';
  lc.font = '700 26px "Folio Caps", Georgia, serif';
  lc.textAlign = 'center';
  lc.textBaseline = 'middle';
  lc.fillText(`${num} · ${(recipe.category || 'RECEITA').toUpperCase()}`, 108 + 135, 131, 240);
  lc.restore();

  // Polaroid / Photo Frame (tilted slightly like Night Kitchen!)
  const px = 148;
  const py = 200;
  const pw = 860;
  const ph = 590;
  lc.save();
  lc.translate(px + pw / 2, py + ph / 2);
  lc.rotate(-0.022);
  lc.shadowColor = 'rgba(38, 22, 12, 0.22)';
  lc.shadowBlur = 24;
  lc.shadowOffsetY = 10;
  lc.fillStyle = '#fffdf9';
  roundRect(lc, -pw / 2, -ph / 2, pw, ph, 10);
  lc.fill();
  lc.shadowColor = 'transparent';

  const ix = -pw / 2 + 28;
  const iy = -ph / 2 + 28;
  const iw = pw - 56;
  const ih = ph - 106;
  lc.save();
  lc.beginPath();
  lc.rect(ix, iy, iw, ih);
  lc.clip();
  if (photoImg) {
    const scale = Math.max(iw / photoImg.width, ih / photoImg.height);
    const dw = photoImg.width * scale;
    const dh = photoImg.height * scale;
    lc.drawImage(photoImg, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
  } else {
    // Warm editorial placeholder illustration when no dish photo uploaded yet
    const pg = lc.createLinearGradient(ix, iy, ix + iw, iy + ih);
    pg.addColorStop(0, '#efe1ca');
    pg.addColorStop(1, '#e1ccb0');
    lc.fillStyle = pg;
    lc.fillRect(ix, iy, iw, ih);
    lc.strokeStyle = 'rgba(122, 82, 50, 0.35)';
    lc.lineWidth = 4;
    lc.beginPath();
    lc.arc(0, -18, 120, 0, Math.PI * 2);
    lc.stroke();
    lc.beginPath();
    lc.arc(0, -18, 86, 0, Math.PI * 2);
    lc.stroke();
    lc.fillStyle = '#7a5232';
    lc.textAlign = 'center';
    lc.font = 'italic 400 32px "Folio Serif", Georgia, serif';
    lc.fillText('Clique em "Editar Receitas" para adicionar a foto do prato', 0, ih / 2 - 42);
  }
  lc.restore();

  // Polaroid bottom caption
  lc.fillStyle = '#4f3827';
  lc.textAlign = 'center';
  lc.font = 'italic 600 34px "Folio Display", "Folio Serif", Georgia, serif';
  lc.fillText(recipe.title || 'Nova Receita', 0, ph / 2 - 36, pw - 80);
  lc.restore();

  // Washi tape holding the photo
  drawWashiTape(lc, px + 140, py + 6, 175, 42, -0.22, 'rgba(198, 88, 70, 0.78)');
  drawWashiTape(ctxOr(lc), px + pw - 135, py + 14, 170, 42, 0.18, 'rgba(104, 146, 108, 0.72)');

  // Ingredients Note Card
  const nx = 116;
  const ny = 845;
  const nw = PAGE_W - 275;
  const nh = 785;
  lc.save();
  lc.translate(nx + nw / 2, ny + nh / 2);
  lc.rotate(0.011);
  lc.shadowColor = 'rgba(42, 24, 12, 0.16)';
  lc.shadowBlur = 20;
  lc.shadowOffsetY = 8;
  lc.fillStyle = '#fffcf2';
  roundRect(lc, -nw / 2, -nh / 2, nw, nh, 14);
  lc.fill();
  lc.shadowColor = 'transparent';
  // Notebook rules inside card
  lc.strokeStyle = 'rgba(166, 142, 114, 0.22)';
  lc.lineWidth = 1.6;
  for (let ly = -nh / 2 + 128; ly < nh / 2 - 34; ly += 52) {
    lc.beginPath();
    lc.moveTo(-nw / 2 + 40, ly);
    lc.lineTo(nw / 2 - 40, ly);
    lc.stroke();
  }
  lc.textAlign = 'left';
  lc.fillStyle = '#8d482b';
  lc.font = '700 32px "Folio Caps", Georgia, serif';
  lc.fillText('INGREDIENTES', -nw / 2 + 48, -nh / 2 + 78);

  const ingList = String(recipe.ingredients || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  lc.font = '400 30px "Folio Serif", Georgia, serif';
  let iy2 = -nh / 2 + 158;
  for (const item of ingList) {
    if (iy2 > nh / 2 - 42) break;
    lc.strokeStyle = '#9c6e4b';
    lc.lineWidth = 2.5;
    lc.strokeRect(-nw / 2 + 48, iy2 - 22, 22, 22);
    lc.fillStyle = '#2c1e15';
    const lines = wrapLines(lc, item, nw - 135);
    for (const ln of lines) {
      if (iy2 > nh / 2 - 42) break;
      lc.fillText(ln, -nw / 2 + 86, iy2);
      iy2 += 52;
    }
  }
  lc.restore();
  drawWashiTape(lc, nx + nw / 2, ny, 210, 40, -0.03, 'rgba(218, 174, 92, 0.72)');

  // Stickers on Left Page
  if (stickers[0]) drawSticker(lc, stickers[0], PAGE_W - 190, 825, 134, 0.16);
  if (stickers[1]) drawSticker(lc, stickers[1], 145, PAGE_H - 135, 122, -0.18);

  // ---------------- RIGHT PAGE: Steps + Info Ticket + Chef Note ----------------
  const right = document.createElement('canvas');
  right.width = PAGE_W;
  right.height = PAGE_H;
  const rc = right.getContext('2d');
  drawPaperBg(rc, recipe.paper || 'cream', 'right');

  // Recipe Title Header
  rc.textAlign = 'left';
  rc.fillStyle = '#2c1c12';
  rc.font = '700 56px "Folio Display", "Folio Serif", Georgia, serif';
  const rTitleLines = wrapLines(rc, recipe.title || 'Nova Receita', PAGE_W - 250).slice(0, 2);
  rTitleLines.forEach((ln, i) => rc.fillText(ln, 148, 145 + i * 64));

  // Vintage Info Ticket Strip (Time · Servings)
  const ty = 170 + rTitleLines.length * 56;
  rc.save();
  rc.fillStyle = '#fff9ea';
  rc.shadowColor = 'rgba(42, 24, 12, 0.12)';
  rc.shadowBlur = 12;
  rc.shadowOffsetY = 4;
  roundRect(rc, 148, ty, PAGE_W - 270, 86, 12);
  rc.fill();
  rc.strokeStyle = 'rgba(158, 112, 70, 0.35)';
  rc.lineWidth = 2;
  rc.setLineDash([8, 6]);
  roundRect(rc, 158, ty + 10, PAGE_W - 290, 66, 8);
  rc.stroke();
  rc.setLineDash([]);
  rc.restore();

  rc.fillStyle = '#6f4228';
  rc.font = '600 28px "Folio Serif", Georgia, serif';
  rc.textBaseline = 'middle';
  const metaParts = [];
  if (recipe.time) metaParts.push(`⏱  ${recipe.time}`);
  if (recipe.servings) metaParts.push(`🍽  ${recipe.servings}`);
  if (recipe.category) metaParts.push(`🏷  ${recipe.category}`);
  rc.fillText(metaParts.join('     ·     ') || 'Receita Especial', 184, ty + 44, PAGE_W - 340);
  rc.textBaseline = 'alphabetic';

  // Steps Card
  const sx = 148;
  const sy = ty + 124;
  const sw = PAGE_W - 260;
  const sh = recipe.note ? 910 : 1160;
  rc.save();
  rc.fillStyle = '#fffdf8';
  rc.shadowColor = 'rgba(40, 24, 14, 0.14)';
  rc.shadowBlur = 18;
  rc.shadowOffsetY = 6;
  roundRect(rc, sx, sy, sw, sh, 16);
  rc.fill();
  rc.restore();
  drawWashiTape(rc, sx + sw - 140, sy, 180, 40, 0.12, 'rgba(196, 94, 72, 0.72)');

  rc.fillStyle = '#8d482b';
  rc.font = '700 30px "Folio Caps", Georgia, serif';
  rc.fillText('MODO DE PREPARO', sx + 48, sy + 76);

  const steps = String(recipe.steps || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  let curY = sy + 138;
  steps.forEach((st, si) => {
    if (curY > sy + sh - 55) return;
    // Numbered circle badge
    rc.save();
    rc.fillStyle = '#8d482b';
    rc.beginPath();
    rc.arc(sx + 68, curY - 10, 20, 0, Math.PI * 2);
    rc.fill();
    rc.fillStyle = '#fff9ef';
    rc.textAlign = 'center';
    rc.textBaseline = 'middle';
    rc.font = '700 22px "Folio Caps", Georgia, serif';
    rc.fillText(String(si + 1), sx + 68, curY - 9);
    rc.restore();

    rc.textAlign = 'left';
    rc.fillStyle = '#2c1e15';
    rc.font = '400 30px "Folio Serif", Georgia, serif';
    const lines = wrapLines(rc, st, sw - 155);
    for (const ln of lines) {
      if (curY > sy + sh - 45) break;
      rc.fillText(ln, sx + 106, curY);
      curY += 44;
    }
    curY += 22;
  });

  // Chef's Secret / Personal Note Sticky Card
  if (recipe.note) {
    const ny2 = sy + sh + 48;
    const nh2 = Math.min(250, PAGE_H - ny2 - 90);
    rc.save();
    rc.translate(sx + sw / 2, ny2 + nh2 / 2);
    rc.rotate(-0.014);
    rc.fillStyle = '#fcf1c8';
    rc.shadowColor = 'rgba(42, 24, 12, 0.16)';
    rc.shadowBlur = 16;
    rc.shadowOffsetY = 6;
    roundRect(rc, -sw / 2 + 24, -nh2 / 2, sw - 48, nh2, 12);
    rc.fill();
    rc.shadowColor = 'transparent';
    rc.fillStyle = '#8d482b';
    rc.font = '700 24px "Folio Caps", Georgia, serif';
    rc.fillText('SEGREDO & ANOTAÇÃO', -sw / 2 + 64, -nh2 / 2 + 54);
    rc.fillStyle = '#3a2719';
    rc.font = 'italic 400 30px "Folio Serif", Georgia, serif';
    const nLines = wrapLines(rc, recipe.note, sw - 140).slice(0, 3);
    nLines.forEach((ln, li) => rc.fillText(ln, -sw / 2 + 64, -nh2 / 2 + 104 + li * 42));
    rc.restore();
    drawWashiTape(rc, sx + sw / 2, ny2, 165, 36, 0.04, 'rgba(104, 146, 108, 0.72)');
  }

  // Stickers on Right Page
  if (stickers[2]) drawSticker(rc, stickers[2], PAGE_W - 165, 190, 126, -0.14);
  if (stickers[3]) drawSticker(rc, stickers[3], PAGE_W - 195, PAGE_H - 165, 134, 0.1);

  return [left, right];
}

const ctxOr = (x) => x;

async function canvasToJpegBytes(canvas, q = 0.88) {
  const blob = await canvasToBlob(canvas, 'image/jpeg', q);
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Compile a Recipe Book data structure into a complete PDF Blob, cover JPEG Blob, outline, and 3D index tabs.
 */
export async function buildRecipeBookArtifacts(data) {
  const doc = await PDFDocument.create();
  doc.setTitle(data.title || 'Nossas Receitas');
  doc.setAuthor(data.author || 'Cozinha da Casa');

  const addCanvasPage = async (canvas, q = 0.88) => {
    const jpgBytes = await canvasToJpegBytes(canvas, q);
    const img = await doc.embedJpg(jpgBytes);
    const page = doc.addPage([PDF_W, PDF_H]);
    page.drawImage(img, { x: 0, y: 0, width: PDF_W, height: PDF_H });
    canvas.width = canvas.height = 1;
  };

  // Page 1: Cover (also kept as coverBlob for the 3D shelf!)
  const coverCanvas = renderCoverCanvas(data);
  const coverBlob = await canvasToBlob(coverCanvas, 'image/jpeg', 0.9);
  await addCanvasPage(coverCanvas, 0.9);

  // Page 2 (Spread 0 Right): Index & Dedication
  await addCanvasPage(renderIndexPage(data), 0.88);

  const outline = [{ title: 'Índice de Receitas', page: 2, depth: 0 }];
  const bookmarks = [];
  const flagNames = {};
  const recipes = data.recipes || [];

  // Each recipe i occupies ONE complete 2-page spread:
  //   Left page = 3 + 2*i (Photo + Ingredients), Right page = 4 + 2*i (Steps + Chef Note)
  //   Spread index (with from=2) = i + 1
  for (let i = 0; i < recipes.length; i++) {
    const r = recipes[i];
    const startPage = 3 + i * 2;
    const spreadIdx = i + 1;
    const [left, right] = await renderRecipeSpread(r, i);
    await addCanvasPage(left, 0.88);
    await addCanvasPage(right, 0.88);
    const num = String(i + 1).padStart(2, '0');
    outline.push({ title: `${num} · ${r.title || 'Receita'}`, page: startPage, depth: 0 });
    // Automatic Night-Kitchen 3D protruding top index tabs (markers.js expects spread numbers + flagNames!)
    bookmarks.push(spreadIdx);
    flagNames[spreadIdx] = `${num} · ${r.title || 'Receita'}`.slice(0, 40);
  }

  // Final Left Page: Kitchen Measures Guide & Notes
  const guidePage = 3 + recipes.length * 2;
  await addCanvasPage(renderKitchenGuidePage(), 0.88);
  outline.push({ title: 'Medidas & Anotações', page: guidePage, depth: 0 });

  const pdfBytes = await doc.save();
  const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
  const pages = guidePage;
  return { pdfBlob, coverBlob, pages, outline, bookmarks, flagNames };
}

/** Create or update a Recipe Book in IndexedDB and return its meta. */
export async function saveRecipeBook(data, existingMeta = null) {
  const { pdfBlob, coverBlob, pages, outline, bookmarks, flagNames } = await buildRecipeBookArtifacts(data);
  const id = existingMeta ? existingMeta.id : 'rcp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const meta = {
    ...(existingMeta || {}),
    id,
    title: data.title || 'Nossas Receitas',
    author: data.subtitle || data.author || 'Cozinha da Casa',
    pages,
    aspect: PDF_W / PDF_H,
    pageW: PDF_W,
    pageH: PDF_H,
    size: pdfBlob.size,
    fileName: `${(data.title || 'Nossas_Receitas').replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`,
    addedAt: existingMeta ? existingMeta.addedAt : Date.now(),
    openedAt: Date.now(),
    spread: existingMeta ? Math.min(existingMeta.spread || 0, Math.max(0, Math.floor((pages - 1) / 2))) : 0,
    from: 2, // Page 1 is the leather Night-Kitchen cover!
    cut: 2,
    coverV: COVER_V,
    bookmarks,
    flagNames,
    outline,
    paper: { type: 'coated' },
    look: {
      ...(existingMeta && existingMeta.look ? existingMeta.look : {}),
      material: 'recipe',
      coverMode: 'image',
      cloth: data.coverColor || '#7b4b32',
      ink: '#f5ebd6',
      accent: '#d9ab5f',
      spineStyle: 'serif',
      type: 2,
    },
    recipeBook: structuredClone(data),
  };
  await store.addBook(meta, pdfBlob, coverBlob);
  return meta;
}

// ------------------------------------------------------------------ Interactive Recipe Studio Modal
function resizeImageToDataUrl(file, maxSide = 920) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxSide / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * scale));
      c.height = Math.max(1, Math.round(im.height * scale));
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(im, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.84));
    };
    im.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    im.src = url;
  });
}

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Open the interactive Recipe Book Editor modal.
 * When saved, calls `onSaved(meta)` so the app reloads/opens the updated 3D recipe book.
 */
export function openRecipeStudio(existingMeta = null, onSaved = null) {
  const existing = document.getElementById('recipe-studio');
  if (existing) existing.remove();

  const data = existingMeta && existingMeta.recipeBook ? structuredClone(existingMeta.recipeBook) : defaultRecipeBookData();
  if (!data.recipes || !data.recipes.length) data.recipes = defaultRecipeBookData().recipes;
  let activeIdx = 0;

  const modal = document.createElement('div');
  modal.id = 'recipe-studio';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Estúdio de Receitas');
  modal.innerHTML = `
    <div class="rs-backdrop"></div>
    <div class="rs-dialog">
      <header class="rs-head">
        <div class="rs-brand">
          <span class="rs-badge">🍳 Livrinho de Receitas</span>
          <input id="rs-title" value="${esc(data.title)}" placeholder="Título do livrinho" aria-label="Título do livrinho">
          <input id="rs-sub" value="${esc(data.subtitle)}" placeholder="Dedicatória (ex.: Para minha esposa ❤️)" aria-label="Dedicatória">
        </div>
        <div class="rs-actions">
          <button type="button" class="btn main" id="rs-save">Salvar no Livrinho</button>
          <button type="button" class="btn" id="rs-close" aria-label="Fechar">✕</button>
        </div>
      </header>
      <div class="rs-cover-bar">
        <span>Cor da capa:</span>
        <div class="rs-colors">${COVER_COLORS.map((c) => `<button type="button" class="rs-swatch" data-color="${c.hex}" style="--c:${c.hex}" title="${c.name}" aria-pressed="${data.coverColor === c.hex}"></button>`).join('')}</div>
      </div>
      <div class="rs-body">
        <aside class="rs-sidebar">
          <div class="rs-side-head">
            <strong>Receitas (<span id="rs-count"></span>)</strong>
            <button type="button" class="btn" id="rs-add">+ Nova</button>
          </div>
          <ul id="rs-list"></ul>
        </aside>
        <section class="rs-form" id="rs-form"></section>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  // Prevent Folio global keyboard shortcuts while typing in the studio
  const stopKeys = (e) => {
    if (e.key === 'Escape') {
      close();
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
  };
  modal.addEventListener('keydown', stopKeys);

  const close = () => modal.remove();
  modal.querySelector('.rs-backdrop').addEventListener('click', close);
  modal.querySelector('#rs-close').addEventListener('click', close);

  const q = (s) => modal.querySelector(s);
  q('#rs-title').addEventListener('input', (e) => (data.title = e.target.value));
  q('#rs-sub').addEventListener('input', (e) => (data.subtitle = e.target.value));
  q('.rs-colors').addEventListener('click', (e) => {
    const b = e.target.closest('[data-color]');
    if (!b) return;
    data.coverColor = b.dataset.color;
    q('.rs-colors').querySelectorAll('[data-color]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });

  const renderList = () => {
    q('#rs-count').textContent = String(data.recipes.length);
    const ul = q('#rs-list');
    ul.innerHTML = data.recipes
      .map(
        (r, i) => `
      <li class="${i === activeIdx ? 'active' : ''}">
        <button type="button" class="rs-item" data-idx="${i}">
          <span class="rs-num">${String(i + 1).padStart(2, '0')}</span>
          <span class="rs-item-t"><b>${esc(r.title || 'Sem nome')}</b><small>${esc(r.category || 'Receita')}</small></span>
        </button>
      </li>`,
      )
      .join('');
  };

  const renderForm = () => {
    const r = data.recipes[activeIdx];
    if (!r) return;
    const stickers = new Set(r.stickers || []);
    const form = q('#rs-form');
    form.innerHTML = `
      <div class="rs-row">
        <label class="rs-field" style="flex:2"><span>Nome da Receita</span><input id="rf-title" value="${esc(r.title)}" placeholder="Ex.: Bolo de Cenoura da Casa"></label>
        <label class="rs-field" style="flex:1"><span>Categoria / Aba</span><input id="rf-cat" value="${esc(r.category)}" placeholder="Almoço, Doce..."></label>
      </div>
      <div class="rs-row">
        <label class="rs-field"><span>Tempo</span><input id="rf-time" value="${esc(r.time)}" placeholder="Ex.: 30 min"></label>
        <label class="rs-field"><span>Porções</span><input id="rf-serv" value="${esc(r.servings)}" placeholder="Ex.: 2 porções"></label>
        <div class="rs-field">
          <span>Foto do Prato</span>
          <div class="rs-photo-ctl">
            <label class="btn rs-upload">📷 ${r.photo ? 'Trocar foto' : 'Escolher foto'}<input type="file" id="rf-photo" accept="image/*" hidden></label>
            ${r.photo ? '<button type="button" class="btn" id="rf-photo-del">Remover</button>' : ''}
          </div>
        </div>
      </div>
      ${r.photo ? `<div class="rs-photo-prev"><img src="${r.photo}" alt="Prévia do prato"></div>` : ''}
      <div class="rs-row">
        <label class="rs-field"><span>Ingredientes (1 por linha)</span><textarea id="rf-ing" rows="6" placeholder="2 xícaras de farinha...">${esc(r.ingredients)}</textarea></label>
        <label class="rs-field"><span>Modo de Preparo (1 passo por linha)</span><textarea id="rf-steps" rows="6" placeholder="Misture os secos...">${esc(r.steps)}</textarea></label>
      </div>
      <label class="rs-field"><span>Segredo do Chef / Anotação Carinhosa</span><input id="rf-note" value="${esc(r.note)}" placeholder="Ex.: Ela ama com raspinhas de limão por cima!"></label>
      <div class="rs-row rs-decor">
        <div class="rs-field">
          <span>Papel da Página</span>
          <div class="rs-papers">${PAPER_THEMES.map((t) => `<button type="button" class="rs-paper-btn" data-paper="${t.key}" style="--pbg:${t.bg}" aria-pressed="${(r.paper || 'cream') === t.key}">${t.label}</button>`).join('')}</div>
        </div>
      </div>
      <div class="rs-field">
        <span>Stickers da Página (até 4 aparecem colados)</span>
        <div class="rs-stickers">${STICKERS.map((s) => `<button type="button" class="rs-sticker-btn" data-st="${s.id}" aria-pressed="${stickers.has(s.id)}">${s.icon} ${s.label}</button>`).join('')}</div>
      </div>
      <div class="rs-form-foot">
        <button type="button" class="btn red" id="rf-del" ${data.recipes.length <= 1 ? 'disabled' : ''}>Excluir esta receita</button>
      </div>
    `;

    const bind = (sel, key, refreshList = false) =>
      form.querySelector(sel).addEventListener('input', (e) => {
        r[key] = e.target.value;
        if (refreshList) renderList();
      });
    bind('#rf-title', 'title', true);
    bind('#rf-cat', 'category', true);
    bind('#rf-time', 'time');
    bind('#rf-serv', 'servings');
    bind('#rf-ing', 'ingredients');
    bind('#rf-steps', 'steps');
    bind('#rf-note', 'note');

    form.querySelector('#rf-photo').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      r.photo = await resizeImageToDataUrl(f);
      renderForm();
    });
    const delPhoto = form.querySelector('#rf-photo-del');
    if (delPhoto)
      delPhoto.addEventListener('click', () => {
        r.photo = null;
        renderForm();
      });

    form.querySelector('.rs-papers').addEventListener('click', (e) => {
      const b = e.target.closest('[data-paper]');
      if (!b) return;
      r.paper = b.dataset.paper;
      form.querySelectorAll('[data-paper]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    form.querySelector('.rs-stickers').addEventListener('click', (e) => {
      const b = e.target.closest('[data-st]');
      if (!b) return;
      const id = b.dataset.st;
      const cur = Array.isArray(r.stickers) ? [...r.stickers] : [];
      const ix = cur.indexOf(id);
      if (ix >= 0) cur.splice(ix, 1);
      else cur.push(id);
      r.stickers = cur.slice(-4);
      const set = new Set(r.stickers);
      form.querySelectorAll('[data-st]').forEach((x) => x.setAttribute('aria-pressed', String(set.has(x.dataset.st))));
    });
    form.querySelector('#rf-del').addEventListener('click', () => {
      if (data.recipes.length <= 1) return;
      data.recipes.splice(activeIdx, 1);
      activeIdx = Math.max(0, activeIdx - 1);
      renderList();
      renderForm();
    });
  };

  q('#rs-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-idx]');
    if (!b) return;
    activeIdx = Number(b.dataset.idx);
    renderList();
    renderForm();
  });

  q('#rs-add').addEventListener('click', () => {
    data.recipes.push({
      id: 'r' + Date.now().toString(36),
      title: 'Nova Receita',
      category: 'Especial',
      time: '30 min',
      servings: '2 porções',
      paper: PAPER_THEMES[data.recipes.length % PAPER_THEMES.length].key,
      photo: null,
      ingredients: '',
      steps: '',
      note: '',
      stickers: ['heart', 'herbs'],
    });
    activeIdx = data.recipes.length - 1;
    renderList();
    renderForm();
    q('#rf-title').focus();
    q('#rf-title').select();
  });

  q('#rs-save').addEventListener('click', async () => {
    const btn = q('#rs-save');
    btn.disabled = true;
    btn.textContent = 'Montando livrinho…';
    try {
      const meta = await saveRecipeBook(data, existingMeta);
      close();
      if (onSaved) await onSaved(meta);
    } catch (err) {
      console.error('saveRecipeBook failed', err);
      btn.disabled = false;
      btn.textContent = 'Salvar no Livrinho';
    }
  });

  renderList();
  renderForm();
}

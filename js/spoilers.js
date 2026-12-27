// PDF 2.0 interactive layer: click-to-reveal 3D spoilers (gabaritos, vacinas, flashcards) and clickable links
// read directly from standard PDF link annotations (`traki://spoiler/...` and `http(s)://...`).
//
// Locked spoilers are painted onto the page texture itself so they bend with the 3D leaf, catch lamp light and
// shadows, work with zoom/loupe, and guarantee zero accidental text bleed. Clicking a locked spoiler reveals the
// crisp Ultra HD vector PDF answer underneath in < 1 ms via GPU sub-rectangle patching (texSubImage2D), caching
// ONLY the rectangular spoiler crops instead of full 4K page canvases (~90% less RAM, 100% lossless Ultra HD).

import { clamp } from './anim.js';

const STORAGE_PREFIX = 'traki.spoilers.v1.';
const UI_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';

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

function drawPadlock(ctx, cx, cy, size, color) {
  const s = size;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.8, s * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // shackle
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.16, s * 0.28, Math.PI, 0, false);
  ctx.stroke();
  // body
  const bw = s * 0.86;
  const bh = s * 0.64;
  roundRect(ctx, cx - bw / 2, cy - s * 0.12, bw, bh, s * 0.14);
  ctx.fill();
  // keyhole
  ctx.fillStyle = '#f4efe4';
  ctx.beginPath();
  ctx.arc(cx, cy + s * 0.16, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function boxOf(sp, W, H) {
  const pad = Math.max(3, Math.round(W * 0.0045));
  const x = Math.max(0, Math.floor(sp.u0 * W) - pad);
  const y = Math.max(0, Math.floor(sp.v0 * H) - pad);
  const x2 = Math.min(W, Math.ceil(sp.u1 * W) + pad);
  const y2 = Math.min(H, Math.ceil(sp.v1 * H) + pad);
  const w = Math.max(20, Math.min(W - x, x2 - x));
  const h = Math.max(20, Math.min(H - y, y2 - y));
  const r = Math.min(Math.round(W * 0.012), h * 0.25);
  return { x, y, w, h, r };
}

export class SpoilerLayer {
  constructor(bookId, onPagesChanged, onStateChanged) {
    this.bookId = bookId;
    this.onPagesChanged = onPagesChanged;
    this.onStateChanged = onStateChanged;
    this.byPage = new Map(); // pageNum -> { spoilers: [], links: [] }
    this.crops = new Map(); // pageNum -> { W, H, h, items: Map(sp.key -> { canvas, x, y, w, h, r }) }
    this.revealed = new Set();
    this.load();
  }

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + this.bookId) || '[]');
      if (Array.isArray(saved)) for (const k of saved) this.revealed.add(String(k));
    } catch {}
  }

  save() {
    try {
      localStorage.setItem(STORAGE_PREFIX + this.bookId, JSON.stringify([...this.revealed]));
    } catch {}
  }

  /** Register parsed interactions for page `n`: `{ spoilers, links }`. */
  registerPage(n, data) {
    if (!data) return;
    const prev = this.byPage.get(n);
    const spoilers = (data.spoilers || []).map((s, idx) => ({
      ...s,
      key: `${n}:${s.id || idx}`,
      hideRect: null,
    }));
    const links = data.links || [];
    this.byPage.set(n, { spoilers, links });
    const hadAny = prev && prev.spoilers.length > 0;
    if (!hadAny && spoilers.length > 0 && this.onStateChanged) this.onStateChanged();
  }

  hasSpoilers(n) {
    const p = this.byPage.get(n);
    return !!(p && p.spoilers.length > 0);
  }

  get totalCount() {
    let count = 0;
    for (const p of this.byPage.values()) count += p.spoilers.length;
    return count;
  }

  get revealedCount() {
    let count = 0;
    for (const p of this.byPage.values()) for (const s of p.spoilers) if (this.revealed.has(s.key)) count++;
    return count;
  }

  get hasAny() {
    return this.totalCount > 0;
  }

  get allRevealed() {
    const total = this.totalCount;
    return total > 0 && this.revealedCount >= total;
  }

  /** Save ONLY the Ultra HD rectangular crops of each spoiler box (~90% less RAM than cloning the whole 4K page). */
  captureCrops(n, sourceCanvas, h) {
    const entry = this.byPage.get(n);
    if (!entry || !entry.spoilers.length) return;
    const W = sourceCanvas.width;
    const H = sourceCanvas.height;
    const prev = this.crops.get(n);
    if (prev && prev.h >= h && prev.W === W && prev.H === H) return;
    if (prev) for (const it of prev.items.values()) it.canvas.width = it.canvas.height = 1;
    const items = new Map();
    for (const sp of entry.spoilers) {
      const b = boxOf(sp, W, H);
      const c = document.createElement('canvas');
      c.width = b.w;
      c.height = b.h;
      c.getContext('2d').drawImage(sourceCanvas, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
      items.set(sp.key, { canvas: c, ...b });
    }
    this.crops.set(n, { W, H, h, items });
  }

  /** Draw one spoiler box at `(ox, oy)` in `ctx`, using page coordinates `(x, y, W, H)` for hitboxes and scale. */
  drawSpoiler(ctx, sp, ox, oy, x, y, w, h, W, H, r) {
    if (this.revealed.has(sp.key)) {
      // Revealed state: crisp PDF commentary underneath + subtle emerald framing + clickable "OCULTAR" pill
      ctx.save();
      roundRect(ctx, ox + 1, oy + 1, w - 2, h - 2, r);
      ctx.strokeStyle = 'rgba(22, 121, 82, 0.42)';
      ctx.lineWidth = Math.max(1.5, W * 0.0018);
      ctx.setLineDash([W * 0.006, W * 0.004]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left emerald ribbon
      ctx.fillStyle = '#1b8a5a';
      roundRect(ctx, ox, oy + 1, Math.max(4, Math.round(W * 0.0055)), h - 2, 3);
      ctx.fill();

      // Top-right "OCULTAR" pill
      const pillFontPx = clamp(Math.round(W * 0.0145), 14, 28);
      ctx.font = `700 ${pillFontPx}px ${UI_FONT}`;
      const pillText = 'OCULTAR';
      const tw = ctx.measureText(pillText).width;
      const pxPad = Math.round(pillFontPx * 0.72);
      const pw = Math.ceil(tw + pxPad * 2);
      const ph = Math.ceil(pillFontPx * 1.72);
      const relPx = w - pw - Math.round(W * 0.008);
      const relPy = Math.round(W * 0.008);

      roundRect(ctx, ox + relPx, oy + relPy, pw, ph, ph / 2);
      ctx.fillStyle = 'rgba(18, 49, 82, 0.88)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, ox + relPx + pw / 2, oy + relPy + ph / 2 + 0.5);

      // Save generous clickable hit box around the OCULTAR pill (in normalized u,v)
      const marginU = 0.012;
      const marginV = 0.009;
      const px = x + relPx;
      const py = y + relPy;
      sp.hideRect = {
        u0: clamp(px / W - marginU, 0, 1),
        v0: clamp(py / H - marginV, 0, 1),
        u1: clamp((px + pw) / W + marginU, 0, 1),
        v1: clamp((py + ph) / H + marginV, 0, 1),
      };
      ctx.restore();
      return;
    }

    // Locked state: opaque archival parchment veil covering 100% of the answer underneath
    sp.hideRect = null;
    ctx.save();
    roundRect(ctx, ox, oy, w, h, r);
    const grad = ctx.createLinearGradient(ox, oy, ox + w, oy + h);
    grad.addColorStop(0, '#f4efe3');
    grad.addColorStop(0.55, '#ede6d6');
    grad.addColorStop(1, '#e5dcc9');
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle diagonal archival hatching clipped inside card
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(18, 52, 86, 0.045)';
    ctx.lineWidth = Math.max(1, W * 0.0012);
    const step = Math.max(12, Math.round(W * 0.018));
    for (let d = -h; d < w + h; d += step) {
      ctx.beginPath();
      ctx.moveTo(ox + d, oy);
      ctx.lineTo(ox + d - h, oy + h);
      ctx.stroke();
    }

    // Left dual accent ribbon (Navy + Gold)
    const barW = Math.max(5, Math.round(W * 0.0075));
    ctx.fillStyle = '#12385e';
    ctx.fillRect(ox, oy, barW, h * 0.65);
    ctx.fillStyle = '#c29237';
    ctx.fillRect(ox, oy + h * 0.65, barW, h * 0.35);
    ctx.restore();

    // Dashed inner border
    roundRect(ctx, ox + 2, oy + 2, w - 4, h - 4, r);
    ctx.strokeStyle = 'rgba(18, 56, 94, 0.34)';
    ctx.lineWidth = Math.max(1.5, W * 0.0018);
    ctx.setLineDash([W * 0.007, W * 0.005]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Content layout adapted to card height (compact vs spacious)
    const compact = h < H * 0.1;
    const cx = ox + w / 2 + barW * 0.25;
    const cy = oy + h / 2;
    const titlePx = clamp(Math.round(W * (compact ? 0.0185 : 0.022)), 16, 38);
    const subPx = clamp(Math.round(W * (compact ? 0.0145 : 0.0165)), 13, 28);
    const title = sp.label || 'Gabarito Comentado';
    const sub = sp.hint || 'Resolva mentalmente e clique aqui para revelar';

    if (compact) {
      const lockSize = Math.round(titlePx * 1.05);
      const leftPad = ox + barW + Math.round(W * 0.025);
      drawPadlock(ctx, leftPad + lockSize * 0.5, cy, lockSize, '#12385e');

      const textX = leftPad + lockSize + Math.round(W * 0.018);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f2d4c';
      ctx.font = `800 ${titlePx}px ${UI_FONT}`;
      ctx.fillText(title, textX, cy - subPx * 0.62, w - (textX - ox) - W * 0.03);
      ctx.fillStyle = '#486079';
      ctx.font = `500 ${subPx}px ${UI_FONT}`;
      ctx.fillText(sub, textX, cy + titlePx * 0.58, w - (textX - ox) - W * 0.03);
    } else {
      const lockSize = clamp(Math.round(W * 0.029), 22, 48);
      const topShift = sp.tag ? -titlePx * 0.1 : 0;

      drawPadlock(ctx, cx, cy - titlePx * 1.85 + topShift, lockSize, '#12385e');

      if (sp.tag) {
        const badgePx = clamp(Math.round(W * 0.013), 12, 23);
        ctx.font = `700 ${badgePx}px ${UI_FONT}`;
        const btw = ctx.measureText(sp.tag).width;
        const bpw = btw + badgePx * 1.85;
        const bph = badgePx * 1.65;
        const bpx = cx - bpw / 2;
        const bpy = cy - titlePx * 0.92 + topShift;
        roundRect(ctx, bpx, bpy, bpw, bph, bph / 2);
        ctx.fillStyle = '#12385e';
        ctx.fill();
        ctx.fillStyle = '#f8e6b8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sp.tag, cx, bpy + bph / 2 + 0.5);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f2d4c';
      ctx.font = `800 ${titlePx}px ${UI_FONT}`;
      ctx.fillText(title, cx, cy + (sp.tag ? titlePx * 0.85 : titlePx * 0.2) + topShift, w - barW - W * 0.06);

      ctx.fillStyle = '#465e78';
      ctx.font = `500 ${subPx}px ${UI_FONT}`;
      ctx.fillText(sub, cx, cy + (sp.tag ? titlePx * 1.98 : titlePx * 1.35) + topShift, w - barW - W * 0.06);
    }

    ctx.restore();
  }

  /** Paint spoiler overlays directly onto `targetCanvas` in place (zero full-page clone!). */
  paintOn(n, targetCanvas) {
    const entry = this.byPage.get(n);
    if (!entry || !entry.spoilers.length) return targetCanvas;
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    const ctx = targetCanvas.getContext('2d');
    for (const sp of entry.spoilers) {
      const b = boxOf(sp, W, H);
      this.drawSpoiler(ctx, sp, b.x, b.y, b.x, b.y, b.w, b.h, W, H, b.r);
    }
    return targetCanvas;
  }

  /** Build tiny Ultra HD sub-rectangle patch canvases for instant GPU texSubImage2D reveal/hide. */
  renderPatches(n) {
    const entry = this.byPage.get(n);
    const rec = this.crops.get(n);
    if (!entry || !entry.spoilers.length || !rec) return null;
    const { W, H, items } = rec;
    const patches = [];
    for (const sp of entry.spoilers) {
      const it = items.get(sp.key);
      if (!it) return null;
      const out = document.createElement('canvas');
      out.width = it.w;
      out.height = it.h;
      const ctx = out.getContext('2d');
      ctx.drawImage(it.canvas, 0, 0);
      this.drawSpoiler(ctx, sp, 0, 0, it.x, it.y, it.w, it.h, W, H, it.r);
      patches.push({ canvas: out, x: it.x, y: it.y, w: it.w, h: it.h });
    }
    return { W, H, patches };
  }

  /** Hit-test normalized page coordinates `(u, v)` against spoilers first, then external links. */
  hit(n, u, v) {
    const entry = this.byPage.get(n);
    if (!entry) return null;
    for (const sp of entry.spoilers) {
      if (!this.revealed.has(sp.key)) {
        if (u >= sp.u0 && u <= sp.u1 && v >= sp.v0 && v <= sp.v1) return { kind: 'spoiler', action: 'reveal', page: n, spoiler: sp };
      } else if (sp.hideRect) {
        const hr = sp.hideRect;
        if (u >= hr.u0 && u <= hr.u1 && v >= hr.v0 && v <= hr.v1) return { kind: 'spoiler', action: 'hide', page: n, spoiler: sp };
      }
    }
    for (const lk of entry.links) {
      if (u >= lk.u0 && u <= lk.u1 && v >= lk.v0 && v <= lk.v1) return { kind: 'link', page: n, url: lk.url };
    }
    return null;
  }

  toggle(sp, pageNum) {
    const open = !this.revealed.has(sp.key);
    if (open) this.revealed.add(sp.key);
    else this.revealed.delete(sp.key);
    this.save();
    if (this.onPagesChanged) this.onPagesChanged([pageNum]);
    if (this.onStateChanged) this.onStateChanged();
    return open;
  }

  setAll(reveal) {
    const touched = [];
    for (const [pageNum, entry] of this.byPage) {
      let changed = false;
      for (const sp of entry.spoilers) {
        const had = this.revealed.has(sp.key);
        if (reveal && !had) {
          this.revealed.add(sp.key);
          changed = true;
        } else if (!reveal && had) {
          this.revealed.delete(sp.key);
          changed = true;
        }
      }
      if (changed) touched.push(pageNum);
    }
    this.save();
    if (touched.length && this.onPagesChanged) this.onPagesChanged(touched);
    if (this.onStateChanged) this.onStateChanged();
    return touched.length;
  }

  evict(keepPages) {
    for (const [n, rec] of this.crops) {
      if (!keepPages.has(n)) {
        for (const it of rec.items.values()) it.canvas.width = it.canvas.height = 1;
        this.crops.delete(n);
      }
    }
  }

  dispose() {
    for (const rec of this.crops.values()) for (const it of rec.items.values()) it.canvas.width = it.canvas.height = 1;
    this.crops.clear();
    this.byPage.clear();
  }
}

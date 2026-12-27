// Performance profiles & lightweight FPS/frame-time telemetry.
//
// Core guarantee: text, graphics and images INSIDE every book stay at full ULTRA HD resolution
// (native pixelRatio + full PDF rasterization texH + 4x supersampling when settled) in EVERY profile,
// including "leve". Speedups come strictly from removing artificial 15/30 FPS caps, trimming redundant
// off-page/back-side shader texture taps, reducing shadow pass overdraw/CPU ray-casting, and caching
// only spoiler crops instead of full 4K canvases.

export const PROFILES = {
  leve: {
    key: 'leve',
    label: 'Leve',
    desc: 'PC fraco / bateria · Texto Ultra HD',
    pageQ: 0, // 0: 1-tap mipmap shine-through, 3-tap dark ground, 2x motion / 4x settled RGSS
    lightFps: 60, // unlocked from 15/30 cap; smooth 60 Hz flames/rain on weak GPUs
    beamFps: 30,
    leafKeys: 15,
    leafFlames: 5, // 25 shadow passes (down from 85), no MSAA
    leafShadeSize: [256, 180],
    leafShadeSamples: 0,
    leafCpuSkip: 2, // pocket diffuse light every 2nd frame while flying
    leafOutlineStep: 2,
    stageMaxBoxes: 10,
    stageDiv: 6,
    stageMaxW: 384,
    stageRushSkip: 3,
    keepPages: 6, // VRAM pages kept around spread (same Ultra HD resolution!)
    maxHandsSize: 40e6, // avoid duplicating huge PDFs in RAM
  },
  fluido: {
    key: 'fluido',
    label: 'Fluido 120+',
    desc: 'Recomendado · 120+ FPS · Texto Ultra HD',
    pageQ: 1, // 1: 1-tap mipmap shine-through (saves 7 4K fetches/px), 3-tap dark ground, 2x motion / 4x settled RGSS
    lightFps: 240, // uncapped — tracks monitor refresh rate (120/144/165/240 Hz)
    beamFps: 60,
    leafKeys: 17,
    leafFlames: 7, // 31 shadow passes (down from 85), no MSAA
    leafShadeSize: [320, 226],
    leafShadeSamples: 0,
    leafCpuSkip: 1,
    leafOutlineStep: 2, // ~50% fewer atan2/sqrt calls per frame, identical soft diffuse light
    stageMaxBoxes: 14,
    stageDiv: 5,
    stageMaxW: 512,
    stageRushSkip: 2,
    keepPages: 8,
    maxHandsSize: 80e6,
  },
  ultra: {
    key: 'ultra',
    label: 'Ultra',
    desc: 'Efeitos no máximo · 120+ FPS · Texto Ultra HD',
    pageQ: 2, // 2: full 4-tap shine-through + back-side metal-type emboss + 9-tap dark ground + 4x RGSS always
    lightFps: 240, // uncapped — tracks monitor refresh rate
    beamFps: 60,
    leafKeys: 51,
    leafFlames: 17, // full 85 shadow passes
    leafShadeSize: [384, 272],
    leafShadeSamples: 0, // LinearFilter soft shadow map does not benefit from 4x MSAA with discard
    leafCpuSkip: 1,
    leafOutlineStep: 1,
    stageMaxBoxes: 24,
    stageDiv: 4,
    stageMaxW: 720,
    stageRushSkip: 1,
    keepPages: 10,
    maxHandsSize: 150e6,
  },
};

export const PROFILE_ORDER = ['leve', 'fluido', 'ultra'];

const KEY_QUALITY = 'folio.quality';
const KEY_HUD = 'folio.hud';

export function loadQuality() {
  try {
    const v = localStorage.getItem(KEY_QUALITY);
    if (v && PROFILES[v]) return v;
  } catch {}
  return 'fluido';
}

export function saveQuality(key) {
  try {
    localStorage.setItem(KEY_QUALITY, key);
  } catch {}
}

export function loadHud() {
  try {
    return localStorage.getItem(KEY_HUD) === '1';
  } catch {
    return false;
  }
}

export function saveHud(on) {
  try {
    localStorage.setItem(KEY_HUD, on ? '1' : '0');
  } catch {}
}

/**
 * Lightweight FPS & frame-time HUD.
 * Reports both active render FPS (when animating/moving) and idle status (0% GPU when reading still).
 */
export class PerfHud {
  constructor() {
    this.enabled = loadHud();
    this.el = null;
    this.frames = 0;
    this.cpuSum = 0;
    this.cpuMax = 0;
    this.winStart = performance.now();
    this.lastDraw = 0;
    this.profileLabel = 'Fluido 120+';
    if (this.enabled) this.mount();
  }

  mount() {
    if (this.el) return;
    const d = document.createElement('div');
    d.id = 'perf-hud';
    d.setAttribute('aria-live', 'off');
    d.textContent = 'FPS —';
    document.body.appendChild(d);
    this.el = d;
  }

  unmount() {
    if (!this.el) return;
    this.el.remove();
    this.el = null;
  }

  setEnabled(on) {
    this.enabled = !!on;
    saveHud(this.enabled);
    if (this.enabled) {
      this.mount();
      this.frames = 0;
      this.cpuSum = 0;
      this.cpuMax = 0;
      this.winStart = performance.now();
    } else this.unmount();
  }

  setProfile(profile) {
    this.profileLabel = profile.label;
    if (this.el && this.frames === 0) this.renderIdle();
  }

  record(cpuMs, now) {
    if (!this.enabled) return;
    // If waking from idle (> 200ms since last drawn frame), start a fresh measurement window so 1-2 static frames never look like "5 FPS"
    if (this.lastDraw && now - this.lastDraw > 200) {
      this.frames = 0;
      this.cpuSum = 0;
      this.cpuMax = 0;
      this.winStart = now;
    }
    this.frames++;
    this.cpuSum += cpuMs;
    if (cpuMs > this.cpuMax) this.cpuMax = cpuMs;
    this.lastDraw = now;
    const elapsed = now - this.winStart;
    if (elapsed >= 350 && this.frames >= 4) {
      const fps = Math.round((this.frames * 1000) / elapsed);
      const avg = (this.cpuSum / this.frames).toFixed(1);
      const peak = this.cpuMax.toFixed(1);
      this.el.textContent = `${fps} FPS · ${avg} ms (pico ${peak}) · ${this.profileLabel}`;
      this.el.dataset.state = fps >= 100 ? 'high' : fps >= 55 ? 'mid' : 'low';
      this.frames = 0;
      this.cpuSum = 0;
      this.cpuMax = 0;
      this.winStart = now;
    }
  }

  tickIdle(now) {
    if (!this.enabled || !this.el) return;
    if (this.lastDraw && now - this.lastDraw > 600 && this.el.dataset.state !== 'idle') {
      this.frames = 0;
      this.cpuSum = 0;
      this.cpuMax = 0;
      this.winStart = now;
      this.renderIdle();
    }
  }

  renderIdle() {
    if (!this.el) return;
    this.el.textContent = `Parado (0% GPU) · ${this.profileLabel}`;
    this.el.dataset.state = 'idle';
  }
}

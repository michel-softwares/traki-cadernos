import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PDFDocument, PDFName, PDFNumber, PDFString, PDFArray, PDFDict } from '../vendor/pdf-lib/pdf-lib.esm.min.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const OBSIDIAN_NOTE = process.argv[2] || 'C:/Users/miche/Desktop/Obsidian/Estudos Concursos/01 - Base de Conhecimento/Língua Portuguesa/Classes de Palavras.md';
const OUT_PDF = process.argv[3] || 'C:/Users/miche/.gemini/antigravity/brain/75757a36-b1cc-4d9e-824c-ee4e4be83339/scratch/Caderno_Traki_Classes_de_Palavras_PDF20.pdf';
const WORK_DIR = path.dirname(OUT_PDF);
const MASCOT_PATH = 'C:/Users/miche/Desktop/Traki/Emotes Traki/traki-professor-joinha-lousa-transparente.png';

fs.mkdirSync(WORK_DIR, { recursive: true });

// Lightweight YAML frontmatter parser tailored for `schema: professor-traki-topic`
function parseFrontmatter(md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const lines = m[1].split(/\r?\n/);
  const data = {};
  let curKey = null;
  for (const line of lines) {
    const arrItem = line.match(/^\s+-\s+(.*)$/);
    if (arrItem && curKey) {
      if (!Array.isArray(data[curKey])) data[curKey] = [];
      data[curKey].push(arrItem[1].trim().replace(/^["']|["']$/g, ''));
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (kv) {
      curKey = kv[1];
      const raw = kv[2].trim();
      if (!raw) {
        data[curKey] = [];
      } else if (/^-?\d+(\.\d+)?$/.test(raw)) {
        data[curKey] = Number(raw);
      } else {
        data[curKey] = raw.replace(/^["']|["']$/g, '');
      }
    }
  }
  return data;
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function spoilerHref(id, { tag = '', label = '', hint = '' } = {}) {
  const p = new URLSearchParams();
  if (tag) p.set('tag', tag);
  if (label) p.set('label', label);
  if (hint) p.set('hint', hint);
  return `traki://spoiler/${encodeURIComponent(id)}?${p.toString()}`;
}

const md = fs.readFileSync(OBSIDIAN_NOTE, 'utf8');
const fm = parseFrontmatter(md);
const mascotB64 = fs.existsSync(MASCOT_PATH) ? fs.readFileSync(MASCOT_PATH).toString('base64') : '';

const titulo = fm.titulo || 'Morfossintaxe: Classes de Palavras';
const disciplina = fm.disciplina || 'Língua Portuguesa';
const bancas = Array.isArray(fm.bancas_foco) && fm.bancas_foco.length ? fm.bancas_foco : ['FCC', 'FGV', 'CEBRASPE', 'IBFC'];
const filters = Array.isArray(fm.track_filters) ? fm.track_filters : ['v2:p:15'];
const cadernos = Array.isArray(fm.cadernos_track) ? fm.cadernos_track : [];
const qFeitas = fm.questoes_feitas ?? 68;
const acertos = fm.acertos ?? 45;
const erros = fm.erros ?? 23;
const taxaSolida = fm.taxa_solida ?? 62;
const taxaAcerto = fm.taxa_acerto ?? 66;
const duvidasAbertas = fm.duvidas_abertas ?? 16;
const proxRevisao = fm.proxima_revisao || '2026-11-22';

const cadernoLabels = [
  { label: 'Bloco I · FCC Nível Médio (39 q.)', id: cadernos[0] },
  { label: 'Revisão Bloco I · Todas as Bancas (40 q.)', id: cadernos[1] },
  { label: 'Bloco I · 4 Bancas FCC/FGV/Cebraspe/IBFC (50 q.)', id: cadernos[2] },
  { label: 'Cirúrgico · Verbos de Ligação (18 q.)', id: cadernos[3] },
].filter((c) => c.id);

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>${esc(titulo)} — Caderno PDF 2.0 Professor Traki</title>
<style>
  @page {
    size: 148mm 210mm;
    margin: 0;
  }
  :root {
    --navy: #0e2a47;
    --navy-mid: #163d66;
    --blue: #0066b3;
    --gold: #c69335;
    --gold-soft: #f7eed9;
    --ink: #1d2c3b;
    --muted: #52687e;
    --paper: #fcfbf8;
    --card: #f2f6fa;
    --line: #d6e1ec;
    --danger: #a62639;
    --ok: #1a7a52;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif;
    color: var(--ink);
  }
  .sheet {
    position: relative;
    width: 148mm;
    height: 210mm;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background: var(--paper);
  }
  .sheet:last-child {
    page-break-after: auto;
    break-after: auto;
  }

  /* ==================== PAGE 1: COVER ==================== */
  .cover {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 13mm 12mm 11mm;
    background:
      radial-gradient(circle at 82% 18%, rgba(198, 147, 53, 0.24) 0%, transparent 48%),
      radial-gradient(circle at 18% 82%, rgba(0, 102, 179, 0.35) 0%, transparent 52%),
      linear-gradient(160deg, #091d33 0%, #102e4f 52%, #0b223b 100%);
    color: #ffffff;
  }
  .cover-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4mm;
  }
  .pill-edition {
    display: inline-block;
    padding: 1.6mm 3.6mm;
    border-radius: 999px;
    background: rgba(198, 147, 53, 0.22);
    border: 1px solid rgba(232, 195, 114, 0.65);
    color: #f6ddb0;
    font-size: 7.2pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .pill-filter {
    font-family: Consolas, monospace;
    font-size: 7.2pt;
    color: rgba(215, 232, 248, 0.82);
    padding: 1.2mm 2.8mm;
    border-radius: 2mm;
    background: rgba(255, 255, 255, 0.08);
  }
  .cover-hero {
    margin-top: 4mm;
  }
  .cover-disc {
    margin: 0 0 2.5mm;
    font-size: 8.6pt;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: #e6c178;
  }
  .cover-title {
    margin: 0 0 3.5mm;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 25pt;
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.01em;
    color: #ffffff;
  }
  .cover-sub {
    margin: 0;
    font-size: 9.8pt;
    line-height: 1.45;
    color: rgba(226, 238, 250, 0.88);
    max-width: 112mm;
  }
  .cover-rule {
    width: 24mm;
    height: 1mm;
    margin: 5mm 0 0;
    background: linear-gradient(90deg, #e2b866, #3598e6);
    border-radius: 2mm;
  }
  .cover-mascot-band {
    display: grid;
    grid-template-columns: 44mm 1fr;
    gap: 5mm;
    align-items: center;
    margin: 3mm 0;
    padding: 4.5mm 5mm;
    border-radius: 4mm;
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid rgba(255, 255, 255, 0.14);
  }
  .cover-mascot-wrap {
    width: 42mm;
    height: 42mm;
    border-radius: 3.5mm;
    background: radial-gradient(circle at 50% 45%, rgba(255,255,255,0.18), rgba(255,255,255,0.03));
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2mm;
  }
  .cover-mascot-wrap img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  .cover-feature-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 2.3mm;
    font-size: 8.4pt;
    line-height: 1.35;
    color: #edf4fb;
  }
  .cover-feature-list li strong { color: #f4d38c; }
  .cover-bottom {
    border-top: 1px solid rgba(232, 195, 114, 0.35);
    padding-top: 4.5mm;
    display: flex;
    flex-direction: column;
    gap: 3mm;
  }
  .banca-row {
    display: flex;
    flex-wrap: wrap;
    gap: 2mm;
  }
  .banca-chip {
    padding: 1.2mm 3mm;
    border-radius: 1.6mm;
    background: rgba(255, 255, 255, 0.12);
    font-size: 7.4pt;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #ffffff;
  }
  .cover-stats {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 8pt;
    color: rgba(220, 234, 248, 0.9);
  }
  .cover-stats strong { color: #f6d58e; }

  /* ==================== SHARED INNER PAGE ==================== */
  .page {
    height: 100%;
    padding: 10.5mm 10.5mm 12mm;
    display: flex;
    flex-direction: column;
  }
  .page-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    border-bottom: 1px solid var(--line);
    padding-bottom: 2mm;
    margin-bottom: 4.5mm;
  }
  .page-kicker {
    font-size: 6.8pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--blue);
  }
  .page-tag {
    font-size: 6.8pt;
    font-weight: 700;
    color: var(--muted);
  }
  h2.sec-title {
    margin: 0 0 3.5mm;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 14.5pt;
    line-height: 1.18;
    color: var(--navy);
  }
  h3.sub-title {
    margin: 3.4mm 0 1.4mm;
    font-size: 9.2pt;
    font-weight: 800;
    color: var(--navy);
  }
  p.txt {
    margin: 0 0 2.2mm;
    font-size: 8.1pt;
    line-height: 1.44;
    color: var(--ink);
  }
  ul.bul {
    margin: 0 0 2.2mm;
    padding-left: 4.4mm;
    font-size: 7.9pt;
    line-height: 1.4;
  }
  ul.bul li { margin-bottom: 1.1mm; }
  code {
    font-family: Consolas, "Courier New", monospace;
    font-size: 7.5pt;
    background: #eaf1f8;
    color: #0e355a;
    padding: 0.2mm 1.1mm;
    border-radius: 1mm;
  }
  .folio-num {
    position: absolute;
    bottom: 5mm;
    font-size: 7.8pt;
    font-weight: 700;
    color: #6b8197;
    font-variant-numeric: tabular-nums;
  }
  .folio-num--right { right: 9.5mm; }
  .folio-num--left { left: 9.5mm; }

  /* ==================== PAGE 2: PAINEL DE COMBATE ==================== */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 2.5mm;
    margin-bottom: 4.5mm;
  }
  .kpi {
    padding: 3mm 2.5mm;
    border-radius: 2.4mm;
    background: var(--card);
    border: 1px solid var(--line);
    text-align: center;
  }
  .kpi--accent {
    background: var(--gold-soft);
    border-color: #e4cc97;
  }
  .kpi__val {
    display: block;
    font-size: 13pt;
    font-weight: 800;
    color: var(--navy);
    line-height: 1.1;
  }
  .kpi__lbl {
    display: block;
    margin-top: 1mm;
    font-size: 6.4pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .progress-card {
    padding: 3.8mm 4.4mm;
    border-radius: 2.8mm;
    background: #ffffff;
    border: 1px solid var(--line);
    margin-bottom: 4.2mm;
  }
  .progress-card h3 {
    margin: 0 0 2.4mm;
    font-size: 8.2pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--navy);
  }
  .bloco-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 1.8mm;
    font-size: 7.9pt;
    line-height: 1.32;
  }
  .bloco-item {
    display: grid;
    grid-template-columns: 5.5mm 1fr;
    align-items: start;
    gap: 1.2mm;
  }
  .badge-st {
    display: inline-block;
    font-weight: 800;
    font-size: 7.5pt;
  }
  .st-done { color: var(--ok); }
  .st-now { color: #b67610; }
  .st-todo { color: #7f94a8; }

  .links-card {
    padding: 3.8mm 4.4mm;
    border-radius: 2.8mm;
    background: #eef5fc;
    border: 1px solid #c7dcef;
    margin-bottom: 4mm;
  }
  .links-card h3 {
    margin: 0 0 2.2mm;
    font-size: 8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--navy);
  }
  .track-link {
    display: block;
    padding: 2mm 2.8mm;
    margin-bottom: 1.6mm;
    border-radius: 1.8mm;
    background: #ffffff;
    border: 1px solid #bfd6ea;
    color: var(--navy-mid);
    text-decoration: none;
    font-size: 7.6pt;
    font-weight: 700;
  }
  .track-link:last-child { margin-bottom: 0; }
  .track-link small {
    display: block;
    font-weight: 400;
    font-size: 6.6pt;
    color: var(--blue);
  }
  .colophon-mini {
    margin-top: auto;
    padding: 3mm 3.6mm;
    border-radius: 2.2mm;
    background: #f5f2ea;
    border-left: 3px solid var(--gold);
    font-size: 7pt;
    line-height: 1.42;
    color: #4b5563;
  }

  /* ==================== PAGE 3: SUMÁRIO ==================== */
  .toc-banner {
    position: relative;
    width: 76%;
    margin: 0 auto 5mm;
    height: 19mm;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .toc-banner svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .toc-banner h2 {
    position: relative;
    z-index: 1;
    margin: -1.6mm 0 0;
    font-size: 15pt;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: #ffffff;
  }
  .toc-ol {
    list-style: none;
    margin: 0 0 5mm;
    padding: 0 2mm;
    display: grid;
    gap: 3mm;
  }
  .toc-row {
    display: grid;
    grid-template-columns: 9mm 1fr;
    gap: 2mm;
    align-items: baseline;
    padding-bottom: 2.2mm;
    border-bottom: 1px dashed #d8e2ec;
  }
  .toc-row:last-child { border-bottom: 0; }
  .toc-p {
    font-size: 10pt;
    font-weight: 800;
    color: var(--gold);
    font-variant-numeric: tabular-nums;
  }
  .toc-main { font-size: 9pt; font-weight: 800; color: var(--navy); display: block; }
  .toc-desc { font-size: 7.6pt; color: var(--muted); display: block; margin-top: 0.5mm; }
  .pdf20-box {
    margin-top: auto;
    padding: 4.5mm 5mm;
    border-radius: 3mm;
    background: linear-gradient(135deg, #0f2c4a 0%, #17416b 100%);
    color: #ffffff;
  }
  .pdf20-box h3 {
    margin: 0 0 2mm;
    font-size: 8.6pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #f4d38c;
  }
  .pdf20-box p {
    margin: 0 0 1.6mm;
    font-size: 7.7pt;
    line-height: 1.45;
    color: rgba(236, 244, 252, 0.94);
  }
  .pdf20-box p:last-child { margin-bottom: 0; }

  /* ==================== TABLES & CALLOUTS ==================== */
  table.clean {
    width: 100%;
    border-collapse: collapse;
    margin: 2mm 0 3.2mm;
    font-size: 7.4pt;
    line-height: 1.35;
  }
  table.clean th {
    background: var(--navy);
    color: #ffffff;
    text-align: left;
    padding: 1.8mm 2.4mm;
    font-weight: 700;
  }
  table.clean td {
    padding: 1.7mm 2.4mm;
    border-bottom: 1px solid #dbe4ee;
    vertical-align: top;
  }
  table.clean tr:nth-child(even) td { background: #f4f7fb; }
  .callout {
    padding: 2.8mm 3.5mm;
    border-radius: 2.2mm;
    background: #eef5fc;
    border-left: 3px solid var(--blue);
    margin: 2mm 0 3mm;
    font-size: 7.6pt;
    line-height: 1.4;
  }
  .callout--gold {
    background: #fbf6e9;
    border-left-color: var(--gold);
  }
  .code-pill {
    display: inline-block;
    padding: 0.4mm 1.8mm;
    border-radius: 1.2mm;
    background: #fdecef;
    color: var(--danger);
    font-weight: 800;
    font-size: 6.9pt;
    white-space: nowrap;
  }

  /* ==================== QUESTIONS + PDF 2.0 SPOILERS ==================== */
  .q-card {
    margin-bottom: 4.5mm;
    padding: 3.4mm 4mm;
    border-radius: 2.6mm;
    background: #ffffff;
    border: 1px solid #d2deea;
  }
  .q-card:last-child { margin-bottom: 0; }
  .q-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.8mm;
  }
  .q-num {
    font-size: 7.8pt;
    font-weight: 800;
    color: #ffffff;
    background: var(--navy);
    padding: 0.7mm 2.4mm;
    border-radius: 1.4mm;
    letter-spacing: 0.05em;
  }
  .q-meta {
    font-size: 7pt;
    font-weight: 700;
    color: var(--muted);
  }
  .q-stem {
    margin: 0 0 2mm;
    font-size: 7.9pt;
    line-height: 1.42;
    color: #162433;
  }
  .q-opts {
    list-style: none;
    margin: 0 0 2.6mm;
    padding: 0;
    display: grid;
    gap: 1.1mm;
    font-size: 7.6pt;
    line-height: 1.34;
  }
  .q-opts li {
    padding-left: 1.2mm;
  }
  .q-opts strong { color: var(--navy); }

  /* PDF 2.0 Interactive Spoiler Container */
  .spoiler-box {
    position: relative;
    padding: 3.2mm 3.6mm 3mm;
    border-radius: 2.2mm;
    background: #f2faf5;
    border: 1px solid #b8dec9;
  }
  .spoiler-hit {
    position: absolute;
    inset: 0;
    display: block;
    z-index: 10;
    text-decoration: none;
    color: transparent;
    font-size: 1px;
    line-height: 1px;
  }
  .spoiler-gabarito {
    margin: 0 0 1.3mm;
    font-size: 7.8pt;
    font-weight: 800;
    color: var(--ok);
    padding-right: 18mm;
  }
  .spoiler-body {
    margin: 0;
    font-size: 7.25pt;
    line-height: 1.38;
    color: #1d3228;
  }
  .spoiler-trap {
    margin: 1.3mm 0 0;
    font-size: 7pt;
    line-height: 1.34;
    color: #6f2634;
  }

  /* ==================== DOUBT FLASHCARDS (PDF 2.0) ==================== */
  .doubt-card {
    margin-bottom: 3.6mm;
    padding: 3mm 3.6mm;
    border-radius: 2.4mm;
    background: #ffffff;
    border: 1px solid #d5e0eb;
  }
  .doubt-card:last-child { margin-bottom: 0; }
  .doubt-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 1.2mm;
  }
  .doubt-title {
    margin: 0;
    font-size: 8.2pt;
    font-weight: 800;
    color: var(--navy);
  }
  .doubt-date {
    font-size: 6.7pt;
    font-weight: 700;
    color: var(--gold);
  }
  .doubt-q {
    margin: 0 0 2mm;
    font-size: 7.6pt;
    font-style: italic;
    line-height: 1.38;
    color: #364b60;
  }
  .doubt-card .spoiler-box {
    min-height: 16mm;
    padding: 2.5mm 3.2mm;
  }

  /* ==================== LINED NOTES ==================== */
  .notes-box {
    margin-top: 4mm;
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 3.2mm 3.8mm;
    border-radius: 2.6mm;
    background: #ffffff;
    border: 1px solid var(--line);
  }
  .notes-box h3 {
    margin: 0 0 2mm;
    font-size: 8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--navy);
  }
  .notes-lines {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .notes-line {
    height: 6.8mm;
    border-bottom: 0.75px solid #d4e0ec;
  }

  /* ==================== PAGE 10: BACK COVER ==================== */
  .back-cover {
    height: 100%;
    padding: 18mm 14mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    text-align: center;
    background: linear-gradient(165deg, #091d33 0%, #102e4f 58%, #0d3a68 100%);
    color: #ffffff;
  }
  .back-badge {
    padding: 2mm 4.5mm;
    border-radius: 999px;
    border: 1px solid rgba(232, 195, 114, 0.55);
    color: #f4d38c;
    font-size: 7.6pt;
    font-weight: 800;
    letter-spacing: 0.16em;
    text-transform: uppercase;
  }
  .back-mid h2 {
    margin: 0 0 3mm;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 16pt;
    color: #ffffff;
  }
  .back-mid p {
    margin: 0 auto;
    max-width: 106mm;
    font-size: 8.8pt;
    line-height: 1.6;
    color: rgba(226, 238, 250, 0.9);
  }
  .back-foot {
    font-size: 7.6pt;
    line-height: 1.55;
    color: rgba(214, 230, 246, 0.8);
  }
  .back-foot strong { color: #f6d58e; }
</style>
</head>
<body>

  <!-- PÁGINA 1: CAPA 3D EDITORIAL PROFESSOR TRAKI -->
  <section class="sheet">
    <div class="cover">
      <div>
        <div class="cover-top">
          <span class="pill-edition">Caderno Interativo &middot; PDF 2.0</span>
          <span class="pill-filter">${esc(filters.join(' · '))}</span>
        </div>

        <div class="cover-hero">
          <p class="cover-disc">${esc(disciplina)}</p>
          <h1 class="cover-title">Morfossintaxe:<br />Classes de Palavras</h1>
          <p class="cover-sub">
            Compilado ao vivo do seu cérebro no Obsidian com aula teórica, Radar FCC, pegadinhas codificadas,
            bateria com <strong>Spoilers 3D clicáveis</strong> e Diário de Dúvidas do Professor Traki.
          </p>
          <div class="cover-rule"></div>
        </div>
      </div>

      <div class="cover-mascot-band">
        <div class="cover-mascot-wrap">
          ${mascotB64 ? `<img src="data:image/png;base64,${mascotB64}" alt="Professor Traki" />` : ''}
        </div>
        <ul class="cover-feature-list">
          <li><strong>Teoria Cirúrgica:</strong> Blocos I e II + Radar das 4 Palavras-Camaleão</li>
          <li><strong>4 Questões FCC:</strong> resolva mentalmente e clique para revelar o gabarito</li>
          <li><strong>6 Flashcards de Dúvidas:</strong> suas dúvidas reais em modo revisão ativa</li>
          <li><strong>Links Track Questões:</strong> abra seus cadernos direto da página 3D</li>
        </ul>
      </div>

      <div class="cover-bottom">
        <div class="banca-row">
          ${bancas.map((b) => `<span class="banca-chip">${esc(b)}</span>`).join('')}
        </div>
        <div class="cover-stats">
          <span><strong>Professor Traki</strong> &middot; Traki Cadernos</span>
          <span>Taxa Sólida: <strong>${esc(taxaSolida)}%</strong> (${esc(qFeitas)} q.)</span>
        </div>
      </div>
    </div>
  </section>

  <!-- PÁGINA 2: 2ª CAPA — PAINEL DE COMBATE (DADOS REAIS DO OBSIDIAN + SQLITE) -->
  <section class="sheet">
    <div class="page">
      <div class="page-head">
        <span class="page-kicker">Painel de Combate &middot; Obsidian Brain</span>
        <span class="page-tag">TRT-22 TI &middot; ${esc(filters[0] || 'v2:p:15')}</span>
      </div>

      <h2 class="sec-title">Seu Raio-X em Classes de Palavras</h2>

      <div class="kpi-grid">
        <div class="kpi"><span class="kpi__val">${esc(qFeitas)}</span><span class="kpi__lbl">Questões</span></div>
        <div class="kpi"><span class="kpi__val">${esc(acertos)} / ${esc(erros)}</span><span class="kpi__lbl">Acertos / Erros</span></div>
        <div class="kpi kpi--accent"><span class="kpi__val">${esc(taxaSolida)}%</span><span class="kpi__lbl">Taxa Sólida</span></div>
        <div class="kpi"><span class="kpi__val">${esc(duvidasAbertas)}</span><span class="kpi__lbl">Dúvidas</span></div>
      </div>

      <div class="progress-card">
        <h3>Linha do Tempo da Trilha</h3>
        <ul class="bloco-list">
          <li class="bloco-item"><span class="badge-st st-done">[x]</span><span><strong>Introdução:</strong> Princípio Zero (Morfologia &times; Morfossintaxe) e 6 Variáveis &times; 4 Invariáveis</span></li>
          <li class="bloco-item"><span class="badge-st st-done">[x]</span><span><strong>Bloco I:</strong> Núcleo Nominal (Substantivo, Artigo, Adjetivo, Numeral e Pronome)</span></li>
          <li class="bloco-item"><span class="badge-st st-now">[&rsaquo;]</span><span><strong>Bloco II (Em andamento):</strong> 6. Verbo (Ligação &times; Nocionais) e 7. Advérbio</span></li>
          <li class="bloco-item"><span class="badge-st st-todo">[ ]</span><span><strong>Bloco III (Próximo):</strong> Preposição, Conjunção e Interjeição</span></li>
        </ul>
      </div>

      <div class="links-card">
        <h3>Cadernos Ancorados no Track Questões (Clicáveis!)</h3>
        ${cadernoLabels
          .map(
            (c) =>
              `<a class="track-link" href="http://127.0.0.1:4317/?caderno=${encodeURIComponent(c.id)}">${esc(c.label)}<small>http://127.0.0.1:4317/?caderno=${esc(c.id)}</small></a>`,
          )
          .join('')}
      </div>

      <div class="colophon-mini">
        <strong>Fonte viva:</strong> <code>01 - Base de Conhecimento/Língua Portuguesa/Classes de Palavras.md</code><br />
        Taxa bruta: <strong>${esc(taxaAcerto)}%</strong> &middot; Próxima revisão agendada: <strong>${esc(proxRevisao)}</strong> &middot; Edição gerada pelo compilador <strong>Traki Cadernos PDF 2.0</strong>.
      </div>
    </div>
  </section>

  <!-- PÁGINA 3: SUMÁRIO EDITORIAL -->
  <section class="sheet">
    <div class="page">
      <div class="toc-banner">
        <svg viewBox="0 0 360 72" preserveAspectRatio="none">
          <path d="M0,0 H360 V54 Q180,76 0,54 Z" fill="#0e2a47" />
        </svg>
        <h2>SUMÁRIO</h2>
      </div>

      <ol class="toc-ol">
        <li class="toc-row">
          <span class="toc-p">04</span>
          <div><span class="toc-main">Bloco I &mdash; Núcleo Nominal e Satélites</span><span class="toc-desc">Princípio Zero, 6 Variáveis &times; 4 Invariáveis, Substantivo, Os 4 papéis do "a", Adjetivo, Numeral e Pronomes.</span></div>
        </li>
        <li class="toc-row">
          <span class="toc-p">05</span>
          <div><span class="toc-main">Bloco II, Radar FCC &amp; Pegadinhas</span><span class="toc-desc">Verbos de Ligação (SE PA-PE-FI-CO-AN-VI-TO + 3 macetes), Advérbio, 4 Palavras-Camaleão e Tabela P/T.</span></div>
        </li>
        <li class="toc-row">
          <span class="toc-p">06</span>
          <div><span class="toc-main">Bateria Ativa FCC &mdash; Questões 01 e 02</span><span class="toc-desc">Os 4 papéis do "a" e Verbo de Ligação &times; Intransitivo de Lugar, com <strong>Spoilers 3D</strong>.</span></div>
        </li>
        <li class="toc-row">
          <span class="toc-p">07</span>
          <div><span class="toc-main">Bateria Ativa FCC &mdash; Questões 03 e 04</span><span class="toc-desc">Meio/Bastante (Advérbio &times; Variável) e Cujo/Onde/Pronome Possessivo, com <strong>Spoilers 3D</strong>.</span></div>
        </li>
        <li class="toc-row">
          <span class="toc-p">08</span>
          <div><span class="toc-main">Diário de Dúvidas Reais &mdash; Flashcards (1/2)</span><span class="toc-desc">Suas 4 primeiras dúvidas do Obsidian transformadas em cartões interativos de revisão ativa.</span></div>
        </li>
        <li class="toc-row">
          <span class="toc-p">09</span>
          <div><span class="toc-main">Diário de Dúvidas (2/2) &amp; Folha de Revisão</span><span class="toc-desc">Dúvidas de <em>cujo</em> e <em>lhe</em> possessivo em Spoiler 3D + área pautada para caneta/lápis.</span></div>
        </li>
      </ol>

      <div class="pdf20-box">
        <h3>Como usar o Modo PDF 2.0 (Sem Spoiler!)</h3>
        <p><strong>1. Resolva antes:</strong> cada questão e cada dúvida vem com o gabarito lacrado diretamente no papel 3D. Use o lápis ou marque mentalmente sua resposta.</p>
        <p><strong>2. Clique para revelar:</strong> toque ou clique dentro do selo de cadeado para destravar o Gabarito Comentado + Código da Pegadinha.</p>
        <p><strong>3. Re-oculte para revisar:</strong> clique em <strong>OCULTAR</strong> no canto da caixa ou pressione <strong>S</strong> (ou o ícone do olho no topo) para lacrar tudo de novo!</p>
      </div>
    </div>
    <span class="folio-num folio-num--right">3</span>
  </section>

  <!-- PÁGINA 4: AULA TEÓRICA — BLOCO I -->
  <section class="sheet">
    <div class="page">
      <div class="page-head">
        <span class="page-kicker">Aula Teórica &middot; Bloco I</span>
        <span class="page-tag">Morfossintaxe · Núcleo Nominal</span>
      </div>

      <h2 class="sec-title">Princípio Zero &amp; Núcleo Nominal</h2>

      <div class="callout">
        <strong>Morfologia</strong> pergunta <em>"O que a palavra é?"</em>; <strong>Sintaxe</strong> pergunta <em>"Qual papel ela faz na frase?"</em>. Na <strong>Morfossintaxe</strong>, o contexto comanda: <em>"O <strong>olhar</strong> corajoso"</em> (verbo &rarr; substantivo) e <em>"Elas falaram <strong>claro</strong>"</em> (adjetivo &rarr; advérbio invariável).
      </div>

      <table class="clean">
        <thead><tr><th>Classes Variáveis (Flexionam &mdash; 6)</th><th>Classes Invariáveis (Fixas &mdash; 4)</th></tr></thead>
        <tbody><tr><td><strong>Substantivo, Artigo, Adjetivo, Numeral, Pronome</strong> e <strong>Verbo</strong></td><td><strong>Advérbio, Preposição, Conjunção</strong> e <strong>Interjeição</strong></td></tr></tbody>
      </table>

      <h3 class="sub-title">1. Substantivo (Concreto &times; Abstrato)</h3>
      <ul class="bul">
        <li><strong>Concreto (existência independente):</strong> reais (<em>mesa, vento, som</em>) ou imaginários/espirituais (<em>fantasma, fada, Deus</em>). <strong>Nunca</strong> pede Complemento Nominal!</li>
        <li><strong>Abstrato (existência dependente):</strong> ações (<em>corrida</em>), sentimentos (<em>medo</em>), qualidades (<em>beleza</em>) e estados (<em>pobreza</em>). Pode pedir CN ou AA.</li>
      </ul>

      <h3 class="sub-title">2. Artigo &mdash; Os 4 Papéis Cirúrgicos do <code>"a"</code> na FCC</h3>
      <ul class="bul">
        <li><strong>Artigo:</strong> antes de substantivo (<em>"<strong>A</strong> decisão foi justa"</em>).</li>
        <li><strong>Preposição:</strong> exigida por verbo/nome, invariável (<em>"Refiro-me <strong>a</strong> você"</em>).</li>
        <li><strong>Pronome demonstrativo (= aquela):</strong> antes de <code>que</code>/<code>de</code> (<em>"<strong>A</strong> que chegou"</em>).</li>
        <li><strong>Pronome pessoal oblíquo (= ela):</strong> ligado a verbo (<em>"Encontrei-<strong>a</strong> ontem"</em>).</li>
      </ul>

      <h3 class="sub-title">3. Adjetivo &amp; 4. Numeral (Armadilhas Clássicas)</h3>
      <ul class="bul">
        <li><strong>Adjetivo posposto</strong> = literal (<em>homem pobre</em>); <strong>anteposto</strong> = figurado (<em>pobre homem</em>).</li>
        <li><strong><code>Meio</code>:</strong> numeral fracionário <strong>varia</strong> (<em>meia xícara</em>); advérbio (= <em>um pouco</em>) é <strong>invariável</strong> (<em>porta meio aberta</em>).</li>
      </ul>

      <h3 class="sub-title">5. Pronome (Substantivo &times; Adjetivo &amp; Relativos)</h3>
      <ul class="bul">
        <li><strong>Substantivo (Substitui):</strong> sozinho (<em>"<strong>Ninguém</strong> veio"</em>). <strong>Adjetivo (Acompanha):</strong> ao lado do nome (<em>"<strong>Algum</strong> candidato faltou"</em>).</li>
        <li><strong><code>Cujo</code>:</strong> indica posse, concorda com o possuído e <strong>proíbe artigo depois</strong> (<em>cujo o livro</em> &times; &rarr; <em>cujo livro</em> &check;).</li>
        <li><strong><code>Onde</code>:</strong> <strong>só retoma lugar físico</strong>; fora disso, use <code>em que / no qual</code>.</li>
      </ul>
    </div>
    <span class="folio-num folio-num--left">4</span>
  </section>

  <!-- PÁGINA 5: AULA TEÓRICA — BLOCO II + RADAR FCC + PEGADINHAS -->
  <section class="sheet">
    <div class="page" style="padding: 9mm 10mm 10.5mm;">
      <div class="page-head" style="margin-bottom: 3.2mm;">
        <span class="page-kicker">Aula Teórica &middot; Bloco II &amp; Radar FCC</span>
        <span class="page-tag">Verbos · Advérbios · Pegadinhas</span>
      </div>

      <h2 class="sec-title" style="margin-bottom: 2.2mm; font-size: 13.5pt;">Verbos de Ligação, Advérbio &amp; Radar FCC</h2>

      <h3 class="sub-title" style="margin-top: 2mm;">6. Verbos de Ligação &mdash; Macete <code>SE PA-PE-FI-CO-AN-VI-TO</code></h3>
      <p class="txt" style="margin-bottom: 1.6mm;">Ligam o sujeito a um estado/característica (<strong>predicativo do sujeito</strong>): <em>ser, estar, parecer, permanecer, ficar, continuar, andar, virar, tornar-se</em>.</p>
      <div class="callout callout--gold" style="padding: 2.2mm 3mm; margin: 1.4mm 0 2mm;">
        <strong>3 Testes Infalíveis de Prova:</strong><br />
        <strong>1) Plural/Adjetivo:</strong> <em>"Eles andam cansad<strong>os</strong>"</em> (VL) &times; <em>"Eles andam depressa"</em> (VI + advérbio).<br />
        <strong>2) Teste do Lugar (<code>Onde?</code> = VI!):</strong> <em>"O livro <strong>está</strong> na estante"</em> e <em>"Onde <strong>fica</strong> o bairro?"</em> são <strong>Verbos Intransitivos</strong>, NÃO de ligação!<br />
        <strong>3) Ação sobre objeto:</strong> <em>"Virou a mesa"</em> (VTD) &times; <em>"A sala virou um caos"</em> (VL).
      </div>

      <h3 class="sub-title" style="margin-top: 2.2mm;">7. Advérbio (Invariável) &times; Satélites do Substantivo</h3>
      <p class="txt" style="margin-bottom: 1.8mm;"><em>"Comprei <strong>muitos</strong> livros"</em> (Pron. Indef., varia) &times; <em>"Eles estudam <strong>muito</strong>"</em> (Advérbio, fixo). <em>"Há provas <strong>bastantes</strong>"</em> (Adjetivo = suficientes) &times; <em>"Elas estão <strong>bastante</strong> preparadas"</em> (Advérbio).</p>

      <h3 class="sub-title" style="margin-top: 2.2mm;">Radar FCC &mdash; As 4 Palavras-Camaleão</h3>
      <table class="clean" style="margin: 1.4mm 0 2.2mm; font-size: 7.1pt;">
        <thead><tr><th style="width:16%">Palavra</th><th>Como matar na hora da prova</th></tr></thead>
        <tbody>
          <tr><td><strong><code>QUE</code></strong></td><td>Troca por <em>o qual</em> = <strong>Pron. Relativo</strong>; oração vira <em>ISSO</em> = <strong>Conj. Integrante</strong>; intensifica adjetivo = <strong>Advérbio</strong>.</td></tr>
          <tr><td><strong><code>SE</code></strong></td><td>Condição = <strong>Conj. Condicional</strong>; vira <em>ISSO</em> = <strong>Conj. Integrante</strong>; VTD + sujeito paciente = <strong>Apassivadora</strong>.</td></tr>
          <tr><td><strong><code>COMO</code></strong></td><td>Início (= <em>já que</em>) = <strong>Causal</strong>; (= <em>conforme</em>) = <strong>Conformativa</strong>; (= <em>na qualidade de</em> + subst.) = <strong>Prep. acidental</strong>.</td></tr>
          <tr><td><strong><code>A / O</code></strong></td><td>Antes de subst. = <strong>Artigo</strong>; exigido por regência = <strong>Preposição</strong>; com verbo = <strong>Pron. Pessoal</strong>; antes de <em>que/de</em> = <strong>Demonstrativo</strong>.</td></tr>
        </tbody>
      </table>

      <h3 class="sub-title" style="margin-top: 2mm;">Catálogo de Pegadinhas Codificadas</h3>
      <table class="clean" style="margin: 1.4mm 0 0; font-size: 7.1pt;">
        <thead><tr><th style="width:22%">Código</th><th>Parece &times; (Armadilha)</th><th>É &check; (Gabarito FCC)</th></tr></thead>
        <tbody>
          <tr><td><span class="code-pill">T4 · Classif.</span></td><td><code>muito/bastante/meio</code> é sempre advérbio.</td><td>Com substantivo <strong>varia</strong> (pron./adj./num.); com verbo/adj. é <strong>advérbio fixo</strong>.</td></tr>
          <tr><td><span class="code-pill">P9 · Instituto</span></td><td><code>estar/ficar</code> é sempre verbo de ligação.</td><td>Com <strong>lugar</strong> (<em>está em casa</em>), é <strong>Verbo Intransitivo</strong>!</td></tr>
          <tr><td><span class="code-pill">P7 · Inversão</span></td><td>Classe gramatical é fixa no dicionário.</td><td>Na <strong>Morfossintaxe</strong>, o contexto muda a classe (conversão).</td></tr>
        </tbody>
      </table>
    </div>
    <span class="folio-num folio-num--right">5</span>
  </section>

  <!-- PÁGINA 6: BATERIA ATIVA FCC — QUESTÕES 01 E 02 COM SPOILERS 3D -->
  <section class="sheet">
    <div class="page">
      <div class="page-head">
        <span class="page-kicker">Bateria Ativa &middot; PDF 2.0</span>
        <span class="page-tag">Estilo FCC · Clique no cadeado para revelar</span>
      </div>

      <article class="q-card">
        <div class="q-head">
          <span class="q-num">QUESTÃO 01</span>
          <span class="q-meta">Estilo FCC · Os 4 papéis do "a"</span>
        </div>
        <p class="q-stem">
          Assinale a alternativa em que o termo destacado <strong>[a]</strong> exerce função de <strong>pronome demonstrativo</strong> (equivalente a <em>aquela</em>):
        </p>
        <ul class="q-opts">
          <li><strong>A)</strong> Entregou <strong>[a]</strong> documentação completa ao relator do processo.</li>
          <li><strong>B)</strong> O servidor dedicou-se <strong>[a]</strong> revisar todos os anexos do edital.</li>
          <li><strong>C)</strong> A proposta vencedora foi <strong>[a]</strong> que apresentou menor impacto orçamentário.</li>
          <li><strong>D)</strong> A comissão convidou-<strong>[a]</strong> para compor a banca avaliadora.</li>
          <li><strong>E)</strong> O parecer faz referência <strong>[a]</strong> decisões anteriores do tribunal.</li>
        </ul>

        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('q1', { tag: 'GABARITO · Q01', label: 'Gabarito Comentado · Questão 01', hint: 'Resolva mentalmente e clique para revelar' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">Gabarito: C — Pronome Demonstrativo (= aquela)</p>
          <p class="spoiler-body">
            Em <strong>C</strong>, <em>"foi <strong>aquela</strong> que apresentou..."</em> — antes de <code>que</code>/<code>de</code> retomando substantivo (<em>proposta</em>), <code>a</code> é <strong>pronome demonstrativo</strong>.
            <strong>A)</strong> Artigo definido (antes de <em>documentação</em>).
            <strong>B)</strong> e <strong>E)</strong> Preposição (exigida por <em>dedicar-se</em> e <em>referência</em>).
            <strong>D)</strong> Pronome pessoal oblíquo átono (= <em>ela</em>, objeto direto).
          </p>
          <p class="spoiler-trap"><strong>Pegadinha T4 (Classificação técnica):</strong> confundir <code>a</code> antes de <code>que</code> com artigo definido.</p>
        </div>
      </article>

      <article class="q-card">
        <div class="q-head">
          <span class="q-num">QUESTÃO 02</span>
          <span class="q-meta">Estilo FCC · Verbo de Ligação &times; Intransitivo</span>
        </div>
        <p class="q-stem">
          Considerando o comportamento morfossintático dos verbos, assinale a frase em que o verbo destacado é <strong>verbo de ligação</strong>:
        </p>
        <ul class="q-opts">
          <li><strong>A)</strong> O prédio da nova vara trabalhista <strong>[fica]</strong> próximo à praça central.</li>
          <li><strong>B)</strong> Os candidatos <strong>[andavam]</strong> apressadamente pelos corredores do prédio.</li>
          <li><strong>C)</strong> Durante a audiência, o advogado <strong>[virou]</strong> a página do processo.</li>
          <li><strong>D)</strong> Após a reforma, o sistema de peticionamento <strong>[permanece]</strong> instável.</li>
          <li><strong>E)</strong> Os processos físicos <strong>[estão]</strong> no arquivo geral desde janeiro.</li>
        </ul>

        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('q2', { tag: 'GABARITO · Q02', label: 'Gabarito Comentado · Questão 02', hint: 'Resolva mentalmente e clique para revelar' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">Gabarito: D — Verbo de Ligação (continuidade de estado)</p>
          <p class="spoiler-body">
            Em <strong>D</strong>, <em>instável</em> é adjetivo/estado do sujeito (<em>sistema</em>) — teste do plural: <em>"Os sistemas permanecem instáveis"</em>.
            <strong>A)</strong> e <strong>E)</strong> Teste do Lugar (<em>Onde?</em>) = <strong>Verbos Intransitivos</strong>!
            <strong>B)</strong> <em>apressadamente</em> é advérbio de modo = <strong>VI</strong>.
            <strong>C)</strong> Ação sobre objeto (<em>a página</em>) = <strong>VTD</strong>.
          </p>
          <p class="spoiler-trap"><strong>Pegadinha P9 (Deslocamento de instituto):</strong> achar que <code>estar</code> e <code>ficar</code> são sempre VL mesmo indicando lugar.</p>
        </div>
      </article>
    </div>
    <span class="folio-num folio-num--left">6</span>
  </section>

  <!-- PÁGINA 7: BATERIA ATIVA FCC — QUESTÕES 03 E 04 COM SPOILERS 3D -->
  <section class="sheet">
    <div class="page">
      <div class="page-head">
        <span class="page-kicker">Bateria Ativa &middot; PDF 2.0</span>
        <span class="page-tag">Estilo FCC · Clique no cadeado para revelar</span>
      </div>

      <article class="q-card">
        <div class="q-head">
          <span class="q-num">QUESTÃO 03</span>
          <span class="q-meta">Estilo FCC · Advérbio &times; Satélite Variável</span>
        </div>
        <p class="q-stem">
          Assinale a alternativa que respeita <strong>integralmente</strong> a norma-padrão quanto à flexão (ou invariabilidade) dos termos destacados:
        </p>
        <ul class="q-opts">
          <li><strong>A)</strong> As servidoras estavam <strong>[meias]</strong> cansadas após o plantão extraordinário.</li>
          <li><strong>B)</strong> Elas apresentaram argumentos <strong>[bastante]</strong> convincentes, mas ainda faltam provas <strong>[bastantes]</strong>.</li>
          <li><strong>C)</strong> As palestrantes falaram <strong>[claras]</strong> sobre os prazos do regimento interno.</li>
          <li><strong>D)</strong> Havia <strong>[bastantes]</strong> pessoas satisfeitas e <strong>[muitos]</strong> motivadas no auditório.</li>
          <li><strong>E)</strong> As portas do plenário permaneceram <strong>[meias]</strong> abertas durante a sessão.</li>
        </ul>

        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('q3', { tag: 'GABARITO · Q03', label: 'Gabarito Comentado · Questão 03', hint: 'Resolva mentalmente e clique para revelar' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">Gabarito: B — Advérbio fixo + Adjetivo plural</p>
          <p class="spoiler-body">
            Em <strong>B</strong>, <em>bastante convincentes</em> modifica adjetivo (<strong>advérbio invariável</strong>); já <em>provas bastantes</em> (= suficientes) modifica substantivo (<strong>adjetivo variável</strong> &check;).
            <strong>A)</strong> e <strong>E)</strong> <em>meio</em> (= um pouco) antes de adjetivo é advérbio fixo (<em>meio cansadas / meio abertas</em>).
            <strong>C)</strong> Adjetivo adverbializado fica fixo (<em>falaram claro</em>).
            <strong>D)</strong> <em>muito motivadas</em> (advérbio modificando adjetivo).
          </p>
          <p class="spoiler-trap"><strong>Pegadinha T4 (Classificação):</strong> flexionar advérbio no feminino/plural por atração sonora.</p>
        </div>
      </article>

      <article class="q-card">
        <div class="q-head">
          <span class="q-num">QUESTÃO 04</span>
          <span class="q-meta">Estilo FCC · Cujo, Onde e Valor Possessivo</span>
        </div>
        <p class="q-stem">
          Assinale a alternativa em que o emprego do pronome destacado está <strong>em conformidade</strong> com a norma culta exigida pela FCC:
        </p>
        <ul class="q-opts">
          <li><strong>A)</strong> Vivemos uma época <strong>[onde]</strong> a informação circula em segundos.</li>
          <li><strong>B)</strong> O acórdão <strong>[cujo o]</strong> fundamento foi citado já transitou em julgado.</li>
          <li><strong>C)</strong> Essa é a instituição <strong>[em cuja]</strong> biblioteca pesquisamos os autos históricos.</li>
          <li><strong>D)</strong> A questão <strong>[aonde]</strong> o parecer chegou exige cautela administrativa.</li>
          <li><strong>E)</strong> O despacho <strong>[o qual]</strong> fizemos alusão ontem foi publicado hoje.</li>
        </ul>

        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('q4', { tag: 'GABARITO · Q04', label: 'Gabarito Comentado · Questão 04', hint: 'Resolva mentalmente e clique para revelar' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">Gabarito: C — Preposição antes de "cujo", zero artigo depois</p>
          <p class="spoiler-body">
            Em <strong>C</strong>, quem pesquisa, pesquisa <strong>em</strong> algum lugar &rarr; preposição <code>em</code> antes de <code>cuja</code> e substantivo direto depois (<em>biblioteca</em>) &check;.
            <strong>A)</strong> e <strong>D)</strong> <code>onde</code>/<code>aonde</code> exigem <strong>lugar físico</strong> (<em>época</em> e <em>questão</em> pedem <em>em que / a que</em>).
            <strong>B)</strong> Proibido artigo após <code>cujo</code>.
            <strong>E)</strong> Quem faz alusão faz alusão <strong>a</strong> &rarr; <strong><code>ao qual</code></strong> (nunca só <em>o qual</em>!).
          </p>
          <p class="spoiler-trap"><strong>Pegadinha P3/P10:</strong> esquecer a preposição antes de <code>cujo</code>/<code>o qual</code> ou aceitar <code>onde</code> para tempo/ideia.</p>
        </div>
      </article>
    </div>
    <span class="folio-num folio-num--right">7</span>
  </section>

  <!-- PÁGINA 8: DIÁRIO DE DÚVIDAS REAIS (FLASHCARDS PDF 2.0 — PARTE 1) -->
  <section class="sheet">
    <div class="page">
      <div class="page-head">
        <span class="page-kicker">Diário de Dúvidas &middot; Flashcards 3D</span>
        <span class="page-tag">Suas dúvidas reais do Obsidian (1/2)</span>
      </div>

      <h2 class="sec-title">Teste sua Memória nas Suas Dúvidas Reais</h2>

      <div class="doubt-card">
        <div class="doubt-head"><h3 class="doubt-title">1. Concreto &times; Abstrato ("E quanto a Fantasma?")</h3><span class="doubt-date">2026-11-17 · FCC</span></div>
        <p class="doubt-q">"Se fantasma não existe de verdade (não dá para pegar), por que é concreto como fada?"</p>
        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('d1', { label: 'Vacina · Concreto vs. Abstrato', hint: 'Lembre a regra e clique para conferir' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">Critério: Existência INDEPENDENTE &times; DEPENDENTE</p>
          <p class="spoiler-body">Esqueça "pegar"! <strong>Concreto</strong> tem existência autônoma (reais: <em>mesa, vento</em>; ou imaginários/espirituais: <em>fantasma, fada, Deus</em>) e <strong>nunca</strong> pede Complemento Nominal. <strong>Abstrato</strong> depende de outro ser (ações, sentimentos, qualidades, estados).</p>
        </div>
      </div>

      <div class="doubt-card">
        <div class="doubt-head"><h3 class="doubt-title">2. Todo / Toda pode ser Numeral?</h3><span class="doubt-date">2026-11-17 · FCC</span></div>
        <p class="doubt-q">"Em 'Toda a classe de 20 alunos', já que engloba os 20 alunos, 'toda' poderia ser numeral?"</p>
        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('d2', { label: 'Vacina · Todo/Toda nunca é Numeral', hint: 'Lembre a regra e clique para conferir' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">NUNCA é Numeral — é Pronome Indefinido!</p>
          <p class="spoiler-body"><strong>Numeral</strong> exige contagem/proporção exata (<em>vinte, metade, dobro, dúzia</em>). <strong>Todo</strong> sem artigo = <em>qualquer</em> (<em>Todo aluno</em>); <strong>Todo + artigo</strong> = <em>inteiro</em> (<em>Toda a classe</em>).</p>
        </div>
      </div>

      <div class="doubt-card">
        <div class="doubt-head"><h3 class="doubt-title">3. Pronome Indefinido &ne; Sujeito Indeterminado</h3><span class="doubt-date">2026-11-17 · FCC</span></div>
        <p class="doubt-q">"Por que 'Ninguém foi à aula' ou 'Alguém ligou' tem Sujeito Simples e não Indeterminado?"</p>
        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('d3', { label: 'Vacina · Indefinição Morfológica vs. Sintática', hint: 'Lembre a regra e clique para conferir' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">Sujeito escrito = Sujeito Simples!</p>
          <p class="spoiler-body">Não confunda não saber <em>quem</em> é na vida real com sujeito indeterminado. Se <code>ninguém / alguém / tudo</code> está escrito como núcleo, o sujeito é <strong>Simples</strong>. Indeterminado só sem sujeito expresso (3ª pl. sem referente ou VTI/VI/VL + <code>se</code>).</p>
        </div>
      </div>

      <div class="doubt-card">
        <div class="doubt-head"><h3 class="doubt-title">4. Onde vs. Aonde (Coisas não físicas)</h3><span class="doubt-date">2026-11-17 · FCC</span></div>
        <p class="doubt-q">"Se 'onde' é só para lugar físico, então o que não é lugar físico usa 'aonde'?"</p>
        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('d4', { label: 'Vacina · Onde e Aonde = Só Lugar Físico', hint: 'Lembre a regra e clique para conferir' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">NÃO! Ambos exigem LUGAR FÍSICO!</p>
          <p class="spoiler-body"><code>onde</code> = lugar estático (verbo pede <em>em</em>); <code>aonde</code> = lugar + movimento (verbo pede <em>a</em>). Fora de lugar físico (época, situação, sentimento): proibido ambos &rarr; use <strong><code>em que / a que / no qual</code></strong>.</p>
        </div>
      </div>
    </div>
    <span class="folio-num folio-num--left">8</span>
  </section>

  <!-- PÁGINA 9: DIÁRIO DE DÚVIDAS (PARTE 2) + FOLHA DE ANOTAÇÕES -->
  <section class="sheet">
    <div class="page">
      <div class="page-head">
        <span class="page-kicker">Diário de Dúvidas (2/2) &amp; Caderno de Revisão</span>
        <span class="page-tag">Use caneta, lápis ou marca-texto abaixo</span>
      </div>

      <div class="doubt-card">
        <div class="doubt-head"><h3 class="doubt-title">5. O que <code>cujo</code> aceita ANTES e DEPOIS?</h3><span class="doubt-date">2026-11-17 · FCC</span></div>
        <p class="doubt-q">"Achei que 'cujo' vinha sempre sozinho, sem preposição. O que pode vir antes e depois?"</p>
        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('d5', { label: 'Vacina · Regência e Concordância de Cujo', hint: 'Lembre a regra e clique para conferir' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">ANTES: preposição (sem crase) · DEPOIS: nunca artigo!</p>
          <p class="spoiler-body">Aceita (e exige!) a preposição pedida pelo termo seguinte (<em>"empresa <strong>em cuja</strong> sede trabalho"</em>). Depois dele é <strong>proibido artigo</strong> (<em>cujo o livro</em> &times;) e proibido verbo — vem o substantivo possuído (admitindo adjetivo no meio: <em>cujo novo livro</em>).</p>
        </div>
      </div>

      <div class="doubt-card">
        <div class="doubt-head"><h3 class="doubt-title">6. Pronome Oblíquo com Valor Possessivo ("não lhe sente a falta")</h3><span class="doubt-date">2026-11-17 · FCC</span></div>
        <p class="doubt-q">"Como ter certeza 100% consciente de que lhe/me/te/nos tem valor possessivo?"</p>
        <div class="spoiler-box">
          <a class="spoiler-hit" href="${esc(spoilerHref('d6', { label: 'Vacina · Teste do Meu/Seu/Dele', hint: 'Lembre o teste e clique para conferir' }))}">&nbsp;</a>
          <p class="spoiler-gabarito">Tire do verbo e coloque após o substantivo como DELE/MEU!</p>
          <p class="spoiler-body"><em>"não <strong>lhe</strong> sente a falta"</em> &rarr; <em>"não sente a falta <strong>dele</strong>"</em> &check; (valor possessivo / Adjunto Adnominal). Já <em>"Ponderam-<strong>lhe</strong>"</em> &rarr; <em>"Ponderam <strong>a ele</strong>"</em> &times; (Objeto Indireto — não é posse!).</p>
        </div>
      </div>

      <div class="notes-box">
        <h3>Minhas Anotações, Erros da Revisão &amp; Macetes</h3>
        <div class="notes-lines">
          ${Array.from({ length: 10 }, () => '<div class="notes-line"></div>').join('')}
        </div>
      </div>
    </div>
    <span class="folio-num folio-num--right">9</span>
  </section>

  <!-- PÁGINA 10: CONTRACAPA EDITORIAL TRAKI -->
  <section class="sheet">
    <div class="back-cover">
      <span class="back-badge">Ecossistema Track Concursos</span>
      <div class="back-mid">
        <h2>Traki Cadernos &middot; PDF 2.0</h2>
        <p>
          Seu cérebro persistente no Obsidian transformado em cadernos vivos de revisão ativa:
          teoria cirúrgica, métricas reais do Track Questões, questões com <strong>Spoilers 3D</strong>
          e suas próprias dúvidas datadas — prontos para reler, grifar, rabiscar e revisar até a aprovação.
        </p>
      </div>
      <div class="back-foot">
        <strong>Professor Traki</strong> &middot; ${esc(disciplina)} &middot; ${esc(titulo)}<br />
        Pressione <strong>S</strong> para ocultar/revelar todos os spoilers &middot; <strong>H</strong> marca-texto &middot; <strong>P</strong> caneta &middot; <strong>B</strong> bandeirinha
      </div>
    </div>
  </section>

</body>
</html>`;

const htmlPath = path.join(WORK_DIR, 'caderno_traki_preview.html');
const rawPdfPath = path.join(WORK_DIR, 'caderno_traki_raw.pdf');
fs.writeFileSync(htmlPath, html, 'utf8');

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
execFileSync(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--no-pdf-header-footer',
  `--print-to-pdf=${rawPdfPath}`,
  'file:///' + htmlPath.replace(/\\/g, '/'),
], { stdio: 'inherit' });

const bytes = fs.readFileSync(rawPdfPath);
const pdfDoc = await PDFDocument.load(bytes);
const pageCount = pdfDoc.getPageCount();
console.log('Generated pages:', pageCount);

pdfDoc.setTitle(`${titulo} — Caderno PDF 2.0`);
pdfDoc.setAuthor('Professor Traki');
pdfDoc.setSubject(`${disciplina} · Caderno Interativo PDF 2.0 com Spoilers 3D`);
pdfDoc.setCreator('Traki Cadernos · Obsidian Compiler');

const ctx = pdfDoc.context;

// PageLabels: 0->"Capa", 1->"ii", 2->"3", ... so Folio coverCut === 3 (p.2 inside-left, p.3 right!)
const nums = PDFArray.withContext(ctx);
const addLabel = (index, dictObj) => {
  nums.push(PDFNumber.of(index));
  nums.push(ctx.obj(dictObj));
};
addLabel(0, { P: PDFString.of('Capa') });
addLabel(1, { S: PDFName.of('r'), St: PDFNumber.of(2) });
addLabel(2, { S: PDFName.of('D'), St: PDFNumber.of(3) });
pdfDoc.catalog.set(PDFName.of('PageLabels'), ctx.obj({ Nums: nums }));

// Outlines (clickable TOC in Folio's Contents panel)
const pages = pdfDoc.getPages();
const outlineEntries = [
  { title: 'Painel de Combate & Cadernos Track', pageIdx: 1 },
  { title: 'Sumário & Como Usar PDF 2.0', pageIdx: 2 },
  { title: 'Bloco I — Núcleo Nominal e Satélites', pageIdx: 3 },
  { title: 'Bloco II, Radar FCC & Pegadinhas', pageIdx: 4 },
  { title: 'Bateria Ativa FCC — Questões 01 e 02 (Spoilers 3D)', pageIdx: 5 },
  { title: 'Bateria Ativa FCC — Questões 03 e 04 (Spoilers 3D)', pageIdx: 6 },
  { title: 'Diário de Dúvidas — Flashcards 3D (1/2)', pageIdx: 7 },
  { title: 'Diário de Dúvidas (2/2) & Anotações', pageIdx: 8 },
  { title: 'Contracapa Traki Cadernos', pageIdx: 9 },
];

const outlinesRef = ctx.nextRef();
const itemRefs = outlineEntries.map(() => ctx.nextRef());
outlineEntries.forEach((entry, idx) => {
  const pageRef = pages[Math.min(entry.pageIdx, pages.length - 1)].ref;
  const dest = PDFArray.withContext(ctx);
  dest.push(pageRef);
  dest.push(PDFName.of('Fit'));
  const dict = PDFDict.withContext(ctx);
  dict.set(PDFName.of('Title'), PDFString.of(entry.title));
  dict.set(PDFName.of('Parent'), outlinesRef);
  dict.set(PDFName.of('Dest'), dest);
  if (idx > 0) dict.set(PDFName.of('Prev'), itemRefs[idx - 1]);
  if (idx < itemRefs.length - 1) dict.set(PDFName.of('Next'), itemRefs[idx + 1]);
  ctx.assign(itemRefs[idx], dict);
});

const outlinesDict = PDFDict.withContext(ctx);
outlinesDict.set(PDFName.of('Type'), PDFName.of('Outlines'));
outlinesDict.set(PDFName.of('First'), itemRefs[0]);
outlinesDict.set(PDFName.of('Last'), itemRefs[itemRefs.length - 1]);
outlinesDict.set(PDFName.of('Count'), PDFNumber.of(itemRefs.length));
ctx.assign(outlinesRef, outlinesDict);
pdfDoc.catalog.set(PDFName.of('Outlines'), outlinesRef);

const finalBytes = await pdfDoc.save();
fs.writeFileSync(OUT_PDF, finalBytes);
console.log('Saved PDF 2.0:', OUT_PDF, `(${Math.round(finalBytes.length / 1024)} KB)`);

// Self-verify link & spoiler annotations inside the generated PDF using pdf-lib low-level inspection
let spoilerCount = 0;
let linkCount = 0;
pages.forEach((p, i) => {
  const annots = p.node.Annots();
  if (!annots) return;
  for (let k = 0; k < annots.size(); k++) {
    const a = annots.lookup(k);
    const act = a?.lookup?.(PDFName.of('A'));
    const uri = act?.lookup?.(PDFName.of('URI'))?.decodeText?.() || '';
    const rect = a?.lookup?.(PDFName.of('Rect'))?.asArray?.().map((x) => Math.round(x.asNumber()));
    if (/^traki:\/\/spoiler\//i.test(uri)) {
      spoilerCount++;
      console.log(`  [Page ${i + 1}] SPOILER ${uri.split('?')[0]} rect=${JSON.stringify(rect)}`);
    } else if (/^https?:\/\//i.test(uri)) {
      linkCount++;
      console.log(`  [Page ${i + 1}] LINK    ${uri} rect=${JSON.stringify(rect)}`);
    }
  }
});
console.log(`Verified PDF 2.0 annotations: ${spoilerCount} spoilers, ${linkCount} external links.`);

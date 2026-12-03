import { TUNING } from './music.js';

function evaluate(frets, rootPc, required) {
  const idx = [];
  frets.forEach((f, i) => { if (f >= 0) idx.push(i); });
  if (idx.length < 4) return null;
  const first = idx[0], last = idx[idx.length - 1];
  if (last - first + 1 !== idx.length) return null; // sem corda muda no meio
  const here = new Set(idx.map(i => (TUNING[i] + frets[i]) % 12));
  for (const r of required) if (!here.has(r)) return null;

  const fretted = idx.filter(i => frets[i] > 0);
  let minF = 0, maxF = 0, barre = false, fingers = 0, barreFrom = -1, barreTo = -1;
  if (fretted.length) {
    minF = Math.min(...fretted.map(i => frets[i]));
    maxF = Math.max(...fretted.map(i => frets[i]));
    if (maxF - minF > 3) return null;
    fingers = fretted.length;
    if (fingers > 4) { // só com pestana
      const low = fretted.filter(i => frets[i] === minF);
      if (low.length < 2) return null;
      const a = low[0], b = low[low.length - 1];
      if (idx.some(i => i > a && i < b && frets[i] === 0)) return null;
      barre = true; barreFrom = a; barreTo = b;
      fingers = fretted.filter(i => frets[i] > minF).length + 1;
      if (fingers > 4) return null;
    }
  }
  const bassIsRoot = (TUNING[first] + frets[first]) % 12 === rootPc;
  const muted = 6 - idx.length;
  const score = fingers * 2 + (maxF - minF) + muted * 0.6 + (barre ? 2.5 : 0)
    + minF * 0.15 + (bassIsRoot ? 0 : 3) - idx.length * 0.4;
  return { frets: frets.slice(), minF, maxF, fingers, barre, barreFrom, barreTo,
    hasOpen: idx.some(i => frets[i] === 0), sounded: idx.length, bassIsRoot, score };
}

export function generateVoicings(rootPc, iv) {
  const pcs = new Set(iv.map(i => (rootPc + i) % 12));
  const required = new Set(pcs);
  if (pcs.size >= 4 && iv.includes(7)) required.delete((rootPc + 7) % 12); // quinta opcional
  const seen = new Set(), out = [];
  for (let base = 1; base <= 21; base++) { // base + 3 chega à casa 24
    const opts = [];
    for (let s = 0; s < 6; s++) {
      const o = [-1];
      if (base <= 3 && pcs.has(TUNING[s] % 12)) o.push(0);
      for (let f = base; f <= base + 3; f++) if (pcs.has((TUNING[s] + f) % 12)) o.push(f);
      opts.push(o);
    }
    const cur = new Array(6);
    const rec = s => {
      if (s === 6) {
        const v = evaluate(cur, rootPc, required);
        if (v) { const k = v.frets.join(','); if (!seen.has(k)) { seen.add(k); out.push(v); } }
        return;
      }
      for (const f of opts[s]) { cur[s] = f; rec(s + 1); }
    };
    rec(0);
  }
  return out.sort((a, b) => a.score - b.score);
}

// '4' (13+) ficou para formas salvas antes; os botões usam 5, 6 e 7 (casas 13–16, 17–19, 20–24)
export const REGIONS = { '1': [0, 4], '2': [5, 8], '3': [9, 12], '4': [13, 24], '5': [13, 16], '6': [17, 19], '7': [20, 24] };

export function filterVoicings(list, f) {
  return list.filter(v => {
    if (f.region !== 'all') {
      const [lo, hi] = REGIONS[f.region];
      if (v.minF < lo || v.minF > hi) return false;
    }
    if (f.open === 'with' && !v.hasOpen) return false;
    if (f.open === 'without' && v.hasOpen) return false;
    if (f.barre === 'with' && !v.barre) return false;
    if (f.barre === 'without' && v.barre) return false;
    if (f.bass === 'root' && !v.bassIsRoot) return false;
    if (v.sounded < f.min) return false;
    return true;
  });
}

// Sistema CAGED: 5 formas de acorde aberto que viram móveis (pestana)
const CAGED = {
  maior: { C: [[-1,3,2,0,1,0], 0], A: [[-1,0,2,2,2,0], 9], G: [[3,2,0,0,0,3], 7], E: [[0,2,2,1,0,0], 4], D: [[-1,-1,0,2,3,2], 2] },
  menor: { C: [[-1,3,1,0,1,-1], 0], A: [[-1,0,2,2,1,0], 9], G: [[3,1,0,0,3,3], 7], E: [[0,2,2,0,0,0], 4], D: [[-1,-1,0,2,3,1], 2] },
};
export const hasCaged = type => !!CAGED[type];
export function cagedShapes(rootPc, type) {
  return Object.entries(CAGED[type]).map(([shape, [tpl, r]]) => {
    const shift = (rootPc - r + 12) % 12;
    const frets = tpl.map(f => f < 0 ? -1 : f + shift);
    const used = frets.filter(f => f > 0);
    const minF = used.length ? Math.min(...used) : 0, maxF = used.length ? Math.max(...used) : 0;
    const low = frets.map((f, i) => f === shift && shift > 0 ? i : -1).filter(i => i >= 0);
    const barre = low.length >= 2;
    return { shape, frets, minF, maxF, barre, barreFrom: low[0], barreTo: low[low.length - 1],
      fingers: barre ? 1 + used.filter(f => f > shift).length : used.length, hasOpen: frets.includes(0) };
  }).sort((a, b) => a.minF - b.minF);
}

/* ---------- formas espalhadas pelo braço (até a casa 24) ---------- */
export function shapeOf(frets, extra = {}) {
  const used = frets.filter(f => f > 0);
  const minF = used.length ? Math.min(...used) : 0, maxF = used.length ? Math.max(...used) : 0;
  return { frets, minF, maxF, barre: false, fingers: used.length, hasOpen: frets.includes(0), ...extra };
}
const key = v => v.frets.join(',');

// a mesma forma 12 casas acima (cordas soltas viram pestana na casa 12)
function up12(v) {
  const frets = v.frets.map(f => (f < 0 ? -1 : f + 12));
  const open = v.frets.map((f, i) => (f === 0 ? i : -1)).filter(i => i >= 0);
  const out = shapeOf(frets, { shape: v.shape, label: v.label });
  if (v.barre) Object.assign(out, { barre: true, barreFrom: v.barreFrom, barreTo: v.barreTo, fingers: v.fingers });
  else if (open.length >= 2) Object.assign(out, { barre: true, barreFrom: open[0], barreTo: open[open.length - 1], fingers: v.fingers + 1 });
  return out;
}
function withOctaves(list) {
  const seen = new Set(), out = [];
  for (const v of list) {
    for (const x of [v, v.maxF + 12 <= 24 ? up12(v) : null]) if (x && !seen.has(key(x))) { seen.add(key(x)); out.push(x); }
  }
  return out.sort((a, b) => a.minF - b.minF || a.maxF - b.maxF);
}

// acorde "completo": CAGED quando existe; senão as melhores formas, uma por região
export function neckPositions(rootPc, type, iv) {
  if (CAGED[type]) return withOctaves(cagedShapes(rootPc, type));
  const best = [];
  for (const v of generateVoicings(rootPc, iv)) {
    if (!v.bassIsRoot) continue;
    if (best.every(b => Math.abs(b.minF - v.minF) >= 3)) best.push(v);
    if (best.length >= 5) break;
  }
  return withOctaves(best);
}

// todas as formas com a nota principal no grave: primeiro as espalhadas pelo braço, depois as outras, da mais fácil para a mais difícil
export function allPositions(rootPc, type, iv) {
  const out = [], seen = new Set();
  for (const v of [...neckPositions(rootPc, type, iv), ...generateVoicings(rootPc, iv).filter(x => x.bassIsRoot)]) {
    const k = v.frets.join(',');
    if (!seen.has(k)) { seen.add(k); out.push(v); }
  }
  return out;
}

// acha na lista a forma com estas casas (null se não houver: forma antiga ou inválida)
export const findVoicing = (list, frets) => (Array.isArray(frets) && list.find(v => v.frets.length === frets.length && v.frets.every((f, i) => f === frets[i]))) || null;

// power chords com a nota base na 6ª, 5ª ou 4ª corda
const POWER = [
  { s: 0, tpl: [0, 2, 2, -1, -1, -1], label: 'base na 6ª corda' },
  { s: 1, tpl: [-1, 0, 2, 2, -1, -1], label: 'base na 5ª corda' },
  { s: 2, tpl: [-1, -1, 0, 2, 3, -1], label: 'base na 4ª corda' },
];
export function powerChords(rootPc) {
  const out = [];
  for (const p of POWER) {
    const f0 = (rootPc - TUNING[p.s] + 12) % 12;
    for (const f of [f0, f0 + 12]) {
      const frets = p.tpl.map(x => (x < 0 ? -1 : x + f));
      if (Math.max(...frets) <= 24) out.push(shapeOf(frets, { label: p.label }));
    }
  }
  return out.sort((a, b) => a.minF - b.minF || a.maxF - b.maxF);
}

// tríades em 3 cordas vizinhas, em todo o braço
const INVERSION = ['fundamental', '1ª inversão', '2ª inversão'];
export function stringSetTriads(rootPc, iv, strings) {
  const pcs = iv.map(i => (rootPc + i) % 12);
  const opts = strings.map(s => { const o = []; for (let f = 0; f <= 24; f++) if (pcs.includes((TUNING[s] + f) % 12)) o.push(f); return o; });
  const out = [];
  for (const a of opts[0]) for (const b of opts[1]) for (const c of opts[2]) {
    const fr = [a, b, c], fretted = fr.filter(f => f > 0);
    if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > 3) continue;
    if (fr.includes(0) && fretted.length && Math.max(...fretted) > 4) continue; // solta + casa alta não dá
    const tones = strings.map((s, i) => (TUNING[s] + fr[i]) % 12);
    if (new Set(tones).size !== 3) continue;
    const frets = [-1, -1, -1, -1, -1, -1];
    strings.forEach((s, i) => { frets[s] = fr[i]; });
    const bass = tones[strings.indexOf(Math.min(...strings))];
    out.push(shapeOf(frets, { label: INVERSION[pcs.indexOf(bass)] }));
  }
  return out.sort((a, b) => a.minF - b.minF || a.maxF - b.maxF);
}

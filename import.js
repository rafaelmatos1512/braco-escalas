// Abrir um arquivo de música e transformar em tablatura e partitura (eventos de tab.js).
// MIDI (.mid): lê as notas do arquivo. Áudio (MP3, WAV…): acha a melodia, uma nota por vez (mesmo método do afinador).
// Sem DOM: o app decodifica o áudio e chama estas funções; todas têm teste em test/import.test.js.
import { detectPitch } from './tuner.js';

const OPEN = [40, 45, 50, 55, 59, 64];
const LO = 40, HI = 84; // do Mi grave (6ª solta) até a casa 20 da 1ª corda

/* ---------- MIDI ---------- */
export function parseMidi(u8) {
  let p = 0;
  const need = n => { if (p + n > u8.length) throw new Error('Arquivo MIDI cortado.'); };
  const str = n => { need(n); let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p + i]); p += n; return s; };
  const u32 = () => { need(4); const v = ((u8[p] << 24) | (u8[p + 1] << 16) | (u8[p + 2] << 8) | u8[p + 3]) >>> 0; p += 4; return v; };
  const u16 = () => { need(2); const v = (u8[p] << 8) | u8[p + 1]; p += 2; return v; };
  const vlq = () => { let v = 0, b; do { b = u8[p++]; v = v * 128 + (b & 0x7f); } while (b & 0x80 && p < u8.length); return v; };
  if (str(4) !== 'MThd') throw new Error('Este arquivo não é MIDI.');
  const hl = u32(); u16(); const ntr = u16(), div = u16(); p += hl - 6;
  if (div & 0x8000) throw new Error('Este tipo de MIDI (tempo SMPTE) não é aceito.');
  const tracks = []; let tempo = null, ts = null;
  for (let t = 0; t < ntr && p + 8 <= u8.length; t++) {
    const id = str(4), len = u32(), end = Math.min(u8.length, p + len);
    if (id !== 'MTrk') { p = end; continue; }
    let tick = 0, run = 0, name = '';
    const on = new Map(), notes = [];
    while (p < end) {
      tick += vlq();
      let st = u8[p];
      if (st & 0x80) { p++; if (st < 0xf0) run = st; } else st = run;
      if (st === 0xff) {
        const type = u8[p++], l = vlq();
        if (type === 0x51 && l === 3 && tempo == null) tempo = (u8[p] << 16) | (u8[p + 1] << 8) | u8[p + 2];
        else if (type === 0x58 && ts == null) ts = u8[p];
        else if (type === 0x03 && !name) for (let i = 0; i < l; i++) name += String.fromCharCode(u8[p + i]);
        p += l;
      } else if (st === 0xf0 || st === 0xf7) p += vlq();
      else if (st >= 0x80) {
        const hi = st & 0xf0, ch = st & 15, d1 = u8[p++], d2 = hi === 0xc0 || hi === 0xd0 ? 0 : u8[p++];
        if (ch === 9) continue; // bateria: não vira nota
        const k = ch * 128 + d1;
        if (hi === 0x90 && d2 > 0) { if (!on.has(k)) on.set(k, tick); }
        else if (hi === 0x80 || hi === 0x90) { const t0 = on.get(k); if (t0 != null) { notes.push({ t: t0, dur: Math.max(1, tick - t0), pitch: d1 }); on.delete(k); } }
      } else break; // byte estranho: para a trilha
    }
    p = end;
    if (notes.length) tracks.push({ name: name.trim() || 'Trilha ' + (tracks.length + 1), notes: notes.sort((a, b) => a.t - b.t || a.pitch - b.pitch) });
  }
  if (!tracks.length) throw new Error('Não achei notas neste arquivo MIDI.');
  return { ppq: div || 480, bpm: tempo ? Math.round(60e6 / tempo) : 120, beats: ts >= 2 && ts <= 6 ? ts : 4, tracks };
}

// coloca no violão: muda de oitava tudo junto para caber, e o que ainda sobrar vai para a oitava mais perto
function fitRange(pitches) {
  let best = 0, bestOut = Infinity;
  for (const k of [0, -12, 12, -24, 24, -36, 36]) {
    const out = pitches.filter(x => x + k < LO || x + k > HI).length;
    if (out < bestOut) { bestOut = out; best = k; }
  }
  return x => { let y = x + best; while (y < LO) y += 12; while (y > HI) y -= 12; return y; };
}

// acha casa e corda para as notas que soam juntas, perto da mão (anchor); cada nota numa corda
function placeChord(pitches, anchor) {
  const used = new Set(), out = [];
  for (const m of [...new Set(pitches)].sort((a, b) => b - a)) {
    let best = null;
    for (let s = 5; s >= 0; s--) {
      if (used.has(s)) continue;
      const f = m - OPEN[s];
      if (f < 0 || f > 20) continue;
      const cost = Math.abs(f - anchor) + (f === 0 ? -0.5 : 0) + (out.length && out.some(([, g]) => Math.abs(g - f) > 4) ? 6 : 0);
      if (!best || cost < best.cost) best = { s, f, cost };
    }
    if (best) { used.add(best.s); out.push([best.s, best.f]); }
  }
  return out;
}

// notas {t, dur, pitch} (t e dur em "ticks"; ppq ticks = 1 tempo) -> eventos { n: [[corda, casa]], d } arredondados à grade
// melody = true: só a nota mais aguda de cada momento (a melodia); senão até 4 notas juntas
export function notesToEvents(notes, ppq, { grid = 0.25, melody = true, beats = 4, max = 3000 } = {}) {
  if (!notes.length) return { ev: [], pickup: 0 };
  const q = x => Math.round(x / ppq / grid) * grid;
  const byT = new Map();
  for (const n of notes) {
    const t = q(n.t), end = Math.max(t + grid, q(n.t + n.dur));
    if (!byT.has(t)) byT.set(t, []);
    byT.get(t).push({ pitch: n.pitch, end });
  }
  const times = [...byT.keys()].sort((a, b) => a - b);
  const fit = fitRange(notes.map(n => n.pitch));
  const ev = [];
  let anchor = 2, cur = Math.floor(times[0] / beats) * beats; // começa no compasso da 1ª nota
  for (let i = 0; i < times.length && ev.length < max; i++) {
    const t = times[i], next = i + 1 < times.length ? times[i + 1] : Infinity;
    let group = byT.get(t).sort((a, b) => b.pitch - a.pitch);
    if (melody) group = group.slice(0, 1); else group = group.slice(0, 4);
    if (t - cur >= grid) ev.push({ n: [], d: t - cur }); // pausa
    const end = Math.min(next, Math.max(...group.map(g => g.end)));
    const d = Math.max(grid, end - t);
    const n = placeChord(group.map(g => fit(g.pitch)), anchor);
    if (!n.length) { cur = t; continue; }
    const top = n[0][1];
    if (top > 4) anchor = top; else if (top > 0) anchor = Math.max(2, Math.min(anchor, top + 1));
    ev.push({ n, d });
    cur = t + d;
  }
  return { ev, pickup: 0 };
}

/* ---------- áudio ---------- */
// altura de cada pedacinho do áudio (mono, já em taxa baixa): midi arredondado ou null (silêncio, barulho)
export function pitchFrames(samples, sr, { win = 1024, hop = 256, from = 0, to = Infinity } = {}) {
  const out = [];
  const last = Math.min(samples.length - win, to);
  for (let i = from; i <= last; i += hop) {
    const r = detectPitch(samples.subarray(i, i + win), sr, 75, 1100);
    out.push(r && r.clarity > 0.8 ? Math.round(69 + 12 * Math.log2(r.freq / 440)) : null);
  }
  return out;
}

// alturas por pedacinho -> notas {t, dur, pitch} em segundos: limpa tremidas e junta pedacinhos iguais
export function framesToNotes(frames, hopSec, minDur = 0.08) {
  const f = frames.map((x, i) => { // mediana de 5: tira saltos de um pedacinho só
    const w = frames.slice(Math.max(0, i - 2), i + 3).filter(v => v != null).sort((a, b) => a - b);
    return x == null || w.length < 3 ? x : w[w.length >> 1];
  });
  const notes = [];
  let start = 0;
  for (let i = 1; i <= f.length; i++) {
    if (i < f.length && f[i] === f[start]) continue;
    if (f[start] != null && (i - start) * hopSec >= minDur) notes.push({ t: start * hopSec, dur: (i - start) * hopSec, pitch: f[start] });
    start = i;
  }
  // nota igual logo depois de um buraco bem curto: é a mesma nota
  const out = [];
  for (const n of notes) {
    const p = out[out.length - 1];
    if (p && p.pitch === n.pitch && n.t - (p.t + p.dur) < 0.05) p.dur = n.t + n.dur - p.t; else out.push({ ...n });
  }
  return out;
}

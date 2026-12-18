// Tablatura e partitura (sem DOM): eventos, posições no braço e desenho em SVG (texto).
// Evento: { n: [[corda, casa], ...], d } — corda 0 = 6ª (mais grave) … 5 = 1ª; d em tempos (1 = semínima).
// n vazio = pausa; várias notas = acorde. O violão soa uma oitava abaixo do que se escreve na partitura.

const OPEN = [40, 45, 50, 55, 59, 64];
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export const midiOf = ([s, f]) => OPEN[s] + f;

// "C#4" (escrito) -> midi escrito
export function noteToMidi(name) {
  const m = /^([A-G])(#{1,2}|b{1,2})?(-?\d)$/.exec(name);
  if (!m) throw new Error('nota inválida: ' + name);
  const acc = !m[2] ? 0 : m[2][0] === '#' ? m[2].length : -m[2].length;
  return LETTER_PC[LETTERS.indexOf(m[1])] + acc + (+m[3] + 1) * 12;
}

// escolhe onde tocar cada nota: perto da 1ª posição (casas 0 a 4), seguindo a mão quando a música sobe
export function placeNote(sounding, anchor = 2) {
  let best = null;
  for (let s = 0; s < 6; s++) {
    const f = sounding - OPEN[s];
    if (f < 0 || f > 19) continue;
    const cost = Math.abs(f - anchor) + (f > anchor + 3 ? 2 : 0) - (f === 0 && anchor <= 3 ? 0.5 : 0);
    if (!best || cost < best.cost || (cost === best.cost && s > best.s)) best = { s, f, cost };
  }
  return best && [best.s, best.f];
}

// música escrita como "E4 E4:0.5 r:1 C5:2" (nota:duração; r = pausa) -> eventos com posição no braço
export function parseSong(text) {
  const ev = [];
  let anchor = 2;
  for (const tok of text.trim().split(/\s+/)) {
    const [nm, dd] = tok.split(':'), d = dd ? +dd : 1;
    if (nm === 'r') { ev.push({ n: [], d }); continue; }
    const p = placeNote(noteToMidi(nm) - 12, anchor);
    if (!p) throw new Error('nota fora do violão: ' + nm);
    if (p[1] > 4) anchor = p[1]; else if (p[1] > 0) anchor = Math.max(2, Math.min(anchor, p[1] + 1));
    ev.push({ n: [p], d });
  }
  return ev;
}

// tablatura escrita como o violonista fala: "corda.casa:duração", corda 6 = Mi grave … 1 = Mi agudo;
// "+" junta notas num acorde e "@Nome" dá nome ao acorde ("6.3+5.2+4.0:4@G"); r = pausa
export function parseTab(text) {
  return text.trim().split(/\s+/).map(tok => {
    const [body, label] = tok.split('@'), [nm, dd] = body.split(':'), d = dd ? +dd : 1;
    const e = { n: nm === 'r' ? [] : nm.split('+').map(x => { const [c, f] = x.split('.').map(Number); return [6 - c, f]; }), d };
    if (e.n.some(([s, f]) => !(s >= 0 && s <= 5 && f >= 0 && f <= 24))) throw new Error('casa inválida: ' + tok);
    if (label) e.label = label;
    return e;
  });
}

// notas numa ordem de alturas (escala, arpejo): sobe e desce, cada uma meio tempo
export function upDown(positions, d = 0.5) {
  const up = [...positions].sort((a, b) => midiOf(a) - midiOf(b) || b[0] - a[0]);
  const down = up.slice(0, -1).reverse();
  const ev = [...up, ...down].map(p => ({ n: [p], d }));
  if (ev.length) ev[ev.length - 1].d = 1;
  return ev;
}

// acorde (casas das 6 cordas, -1 = não toca) -> evento
export const chordEvent = (frets, d = 4) => ({ n: frets.map((f, s) => (f >= 0 ? [s, f] : null)).filter(Boolean), d });
export const eventFrets = e => { const fr = [-1, -1, -1, -1, -1, -1]; e.n.forEach(([s, f]) => { fr[s] = f; }); return fr; };
export const totalBeats = ev => ev.reduce((t, e) => t + e.d, 0);

// muda o tom de tudo em k meios-tons; a nota fica na mesma corda quando dá, senão vai para outra perto.
// Devolve null se alguma nota sair do violão ou se duas notas de um acorde caírem na mesma corda.
export function transposeEv(ev, k) {
  const out = [];
  for (const e of ev) {
    const n = [];
    for (const [s, f] of e.n) {
      const p = f + k >= 0 && f + k <= 22 ? [s, f + k] : placeNote(midiOf([s, f]) + k, Math.max(2, Math.min(12, f + k)));
      if (!p || n.some(q => q[0] === p[0])) return null;
      n.push(p);
    }
    out.push({ n, d: e.d });
  }
  return out;
}

// confere uma música guardada (do navegador, do servidor ou de um arquivo) antes de usar
export function validTab(t) {
  return !!t && typeof t.id === 'string' && typeof t.name === 'string' && Array.isArray(t.ev) && t.ev.length <= 5000 &&
    t.ev.every(e => e && Array.isArray(e.n) && typeof e.d === 'number' && e.d > 0 && e.d <= 16 &&
      (e.label === undefined || (typeof e.label === 'string' && e.label.length <= 20)) &&
      e.n.every(p => Array.isArray(p) && Number.isInteger(p[0]) && p[0] >= 0 && p[0] <= 5 && Number.isInteger(p[1]) && p[1] >= 0 && p[1] <= 24));
}

/* ---------- desenho ---------- */
// nome escrito de uma nota tocada (o violão escreve uma oitava acima): letra, acidente e posição na pauta
function written(sounding, spell) {
  const m = sounding + 12, pc = ((m % 12) + 12) % 12;
  const name = spell(pc);
  const li = LETTERS.indexOf(name[0]), acc = name.slice(1);
  const alt = acc.startsWith('#') ? acc.length : -acc.length;
  const oct = Math.floor((m - alt - LETTER_PC[li]) / 12) - 1;
  return { pos: oct * 7 + li, acc, letter: name[0] }; // pos 30 = E4 (linha de baixo da pauta)
}
const ACC = { '#': '♯', '##': '𝄪', 'b': '♭', 'bb': '𝄫' };
const SOLFA = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
// nome de uma nota para escrever embaixo: "C♯" ou "Dó♯"
export function noteLabel(p, spell, style = 'abc') {
  const w = written(midiOf(p), spell);
  return (style === 'doremi' ? SOLFA[w.letter] : w.letter) + (ACC[w.acc] || '');
}
// contagem do tempo dentro do compasso: 1, 2, 3… e "e" no meio do tempo
export function countLabel(b, beats) {
  const p = ((b % beats) + beats) % beats;
  if (Math.abs(p - Math.round(p)) < 1e-6) return String((Math.round(p) % beats) + 1);
  if (Math.abs(p - Math.floor(p) - 0.5) < 1e-6) return 'e';
  return '';
}

// desenha partitura e/ou tablatura, quebrando em linhas; cada evento num <g data-i> para acender ao tocar
// pickup = tempos antes do 1º compasso (anacruse); names = 'abc' | 'doremi' escreve o nome de cada nota embaixo;
// count = escreve a contagem (1 e 2 e…); strings = número das cordas no lugar de TAB
export function scoreSvg(ev, { staff = true, tab = true, sharps = true, spell = null, beats = 4, width = 1000, pickup = 0, names = null, count = false, strings = false } = {}) {
  spell = spell || (pc => (sharps ? SHARP : FLAT)[pc]);
  const L = 58, R = 12, ST = staff ? 92 : 0, TB = tab ? 82 : 0, NM = names ? 20 : 0, CT = count ? 18 : 0, ROW = ST + TB + NM + CT + 16;
  const wOf = e => Math.max(e.n.length > 1 ? 40 : 30, Math.min(150, e.d * 44));
  // quebra em linhas
  const rows = [[]];
  let x = L, beat = pickup > 0 && pickup < beats ? beats - pickup : 0;
  ev.forEach((e, i) => {
    const w = wOf(e);
    if (x + w > width - R && rows[rows.length - 1].length) { rows.push([]); x = L; }
    const bar = beat > 0 && Math.abs(beat / beats - Math.round(beat / beats)) < 1e-6;
    rows[rows.length - 1].push({ e, i, x: x + (bar ? 8 : 0), w, bar, b: beat });
    x += w + (bar ? 8 : 0); beat += e.d;
  });
  const H = rows.length * ROW + 8;
  let out = `<svg class="tabsvg" viewBox="0 0 ${width} ${H}" role="img" aria-label="Partitura e tablatura">`;
  rows.forEach((row, r) => {
    const top = r * ROW + 8, sTop = top + 24, tTop = top + ST + 10;
    const lineEnd = row.length ? row[row.length - 1].x + row[row.length - 1].w : L;
    if (staff) {
      for (let k = 0; k < 5; k++) out += `<line x1="10" x2="${lineEnd}" y1="${sTop + k * 10}" y2="${sTop + k * 10}" class="sl"/>`;
      out += `<text x="14" y="${sTop + 36}" class="clef">𝄞</text><text x="38" y="${sTop + 52}" class="oct">8</text>`;
    }
    if (tab) {
      for (let k = 0; k < 6; k++) out += `<line x1="10" x2="${lineEnd}" y1="${tTop + k * 12}" y2="${tTop + k * 12}" class="sl"/>`;
      if (strings) for (let k = 0; k < 6; k++) out += `<text x="22" y="${tTop + k * 12 + 4}" class="tstr">${k + 1}</text>`;
      else ['T', 'A', 'B'].forEach((c, k) => { out += `<text x="22" y="${tTop + 19 + k * 17}" class="tabl">${c}</text>`; });
    }
    const nTop = top + ST + TB + 14, cTop = nTop + NM;
    if (names) out += `<text x="22" y="${nTop}" class="tstr">Nota</text>`;
    if (count) out += `<text x="22" y="${cTop}" class="tstr">Conte</text>`;
    for (const { e, i, x: x0, w, bar, b } of row) {
      if (bar) {
        if (staff) out += `<line x1="${x0 - 6}" x2="${x0 - 6}" y1="${sTop}" y2="${sTop + 40}" class="bl"/>`;
        if (tab) out += `<line x1="${x0 - 6}" x2="${x0 - 6}" y1="${tTop}" y2="${tTop + 60}" class="bl"/>`;
      }
      const cx = x0 + Math.min(w / 2, 16);
      out += `<g data-i="${i}"><rect x="${x0 - 3}" y="${top}" width="${w}" height="${ST + TB + NM + CT + 4}" class="hit"/>`;
      if (staff) out += noteGlyphs(e, cx, sTop, spell);
      if (tab) {
        for (const [s, f] of e.n) {
          const y = tTop + (5 - s) * 12;
          const tw = String(f).length * 8 + 4;
          out += `<rect x="${cx - tw / 2}" y="${y - 7}" width="${tw}" height="14" class="tbg"/><text x="${cx}" y="${y + 5}" class="tn">${f}</text>`;
        }
        if (!e.n.length) out += `<text x="${cx}" y="${tTop + 35}" class="tr">·</text>`;
      }
      if (names) {
        const lb = (typeof e.label === 'string' && e.label) || (e.n.length && e.n.length <= 2 ? [...e.n].sort((a, c) => midiOf(a) - midiOf(c)).map(p => noteLabel(p, spell, names)).join(' ') : '');
        if (lb) out += `<text x="${cx}" y="${nTop}" class="nm">${lb.replace(/[&<>]/g, '')}</text>`;
      }
      if (count) { const c = countLabel(b, beats); if (c) out += `<text x="${cx}" y="${cTop}" class="ct${c === '1' ? ' one' : ''}">${c}</text>`; }
      out += '</g>';
    }
    if (row.length && r === rows.length - 1) {
      const xe = lineEnd;
      if (staff) out += `<line x1="${xe}" x2="${xe}" y1="${sTop}" y2="${sTop + 40}" class="bl end"/>`;
      if (tab) out += `<line x1="${xe}" x2="${xe}" y1="${tTop}" y2="${tTop + 60}" class="bl end"/>`;
    }
  });
  return out + '</svg>';
}

function noteGlyphs(e, cx, sTop, spell) {
  const y = pos => sTop + 40 - (pos - 30) * 5;
  let out = '';
  if (!e.n.length) { // pausas
    if (e.d >= 4) out += `<rect x="${cx - 7}" y="${sTop + 10}" width="14" height="5" class="nh"/>`;
    else if (e.d >= 2) out += `<rect x="${cx - 7}" y="${sTop + 15}" width="14" height="5" class="nh"/>`;
    else out += `<text x="${cx}" y="${sTop + 28}" class="rest">${e.d >= 1 ? '𝄽' : '𝄾'}</text>`;
    return out;
  }
  const notes = e.n.map(p => written(midiOf(p), spell)).sort((a, b) => a.pos - b.pos);
  const hollow = e.d >= 2, stem = e.d < 4, dotted = [0.375, 0.75, 1.5, 3, 6].includes(e.d);
  // linhas suplementares
  const lo = notes[0].pos, hi = notes[notes.length - 1].pos;
  for (let p = 28; p >= lo; p -= 2) out += `<line x1="${cx - 10}" x2="${cx + 10}" y1="${y(p)}" y2="${y(p)}" class="sl"/>`;
  for (let p = 40; p <= hi; p += 2) out += `<line x1="${cx - 10}" x2="${cx + 10}" y1="${y(p)}" y2="${y(p)}" class="sl"/>`;
  notes.forEach((n, k) => {
    const shift = k > 0 && n.pos - notes[k - 1].pos === 1 ? 12 : 0; // segunda colada: cabeça ao lado
    out += `<ellipse cx="${cx + shift}" cy="${y(n.pos)}" rx="6.2" ry="4.6" transform="rotate(-20 ${cx + shift} ${y(n.pos)})" class="${hollow ? 'nh hol' : 'nh'}"/>`;
    if (n.acc) out += `<text x="${cx - 12}" y="${y(n.pos) + 5}" class="acc">${ACC[n.acc] || ''}</text>`;
    if (dotted) out += `<circle cx="${cx + shift + 11}" cy="${y(n.pos) - ((n.pos % 2) ? 0 : 3)}" r="1.8" class="nh"/>`;
  });
  if (stem) {
    const up = (lo + hi) / 2 < 34;
    const sx = up ? cx + 5.6 : cx - 5.6, y1 = up ? y(lo) : y(hi), y2 = up ? y(hi) - 32 : y(lo) + 32;
    out += `<line x1="${sx}" x2="${sx}" y1="${y1}" y2="${y2}" class="stem"/>`;
    if (e.d < 1) {
      const flags = e.d <= 0.25 ? 2 : 1;
      for (let k = 0; k < flags; k++) {
        const fy = y2 + (up ? k * 7 : -k * 7);
        out += up ? `<path d="M${sx} ${fy} q8 6 6 16" class="flag"/>` : `<path d="M${sx} ${fy} q8 -6 6 -16" class="flag"/>`;
      }
    }
  }
  return out;
}


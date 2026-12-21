import { CHORD_ORDER, SHARP, FLAT, SCALES, CHORD_TYPES, SCALE_INFO, STEP_NAME, noteName, noteAt, ptOf, spelledScale, spelledChord, nameMap, intervalNames, scaleDegreeLabels, spellChordFromRoot, harmonicField7, PROGRESSIONS, PROG_STYLES, progRoman, progNick, progressionChords, tensionChords, customChords, itemsFromChords,
  scaleNotes, harmonicField, scaleChords, scaleParent, oneOctave } from './music.js';
import { midiAt, playNote, strum, sequence, schedule, stopAll, soundOn, setSound, drum } from './audio.js';
import { STRINGS as TSTR, nearestString, centsToString, tuneStatus, startMic, stopMic, micOn } from './tuner.js';
import { createPlayer, GROOVES, GROOVE_ORDER, GROOVE_OF } from './backing.js';
import * as api from './api.js';
import { parseSong, parseTab, upDown, chordEvent, eventFrets, scoreSvg, midiOf, transposeEv, validTab } from './tab.js';
import { SONGS, CATS, SEARCH_SITES } from './songs.js';
import { parseMidi, notesToEvents, pitchFrames, framesToNotes } from './import.js';
import { REGIONS, shapeOf, generateVoicings, filterVoicings, cagedShapes, hasCaged, neckPositions, allPositions, findVoicing, powerChords, stringSetTriads } from './chords.js';

const $ = id => document.getElementById(id);
const state = {
  tab: 'escalas', fsel: null, hide: false, revealed: new Set(), revealKey: '', root: 5, scale: 'Maior', frets: 12, sharps: true, all: false, sel: null,
  frets2: 24, croot: 0, ctype: 'maior', cvoice: null,
  cf: { region: 'all', open: 'any', barre: 'any', bass: 'root', min: 4 },
  g: { root: 4, kind: 'pow', tri: 'maior', set: '5,4,3', ext: '7', pos: null, labels: 'notes' },
  p: { key: 0, mode: 'maior', idx: 0, step: 0, pos: null, labels: 'notes', playing: false, src: 'ready', mine: 0, ed: null, style: '' },
};
let tabJump = false; // trocar de tela sempre começa do topo (a proteção de rolagem não segura)
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) {
    const v = attrs[k];
    // cores do tema (var(--x)) precisam ir no style; atributo SVG não entende var()
    if ((k === 'fill' || k === 'stroke') && typeof v === 'string' && v.startsWith('var(')) e.style[k] = v;
    else e.setAttribute(k, v);
  }
  parent.appendChild(e); return e;
};
const nn = n => noteName(n, state.sharps);
const dual = (pc, suf = '') => SHARP[pc] === FLAT[pc] ? SHARP[pc] + suf : `${SHARP[pc]}${suf} / ${FLAT[pc]}${suf}`;
const STRING_NAMES = ['6ª corda (a mais grossa)', '5ª corda', '4ª corda', '3ª corda', '2ª corda', '1ª corda (a mais fina)'];
const ORD = ['1ª', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª'];

/* ---------- braço (linhas empilhadas) ---------- */
function drawRow(host, from, to, o) {
  const FW = 64, SG = 40, LEFT = 48, TOP = 24, n = to - from + 1;
  const W = LEFT + n * FW + 12, H = TOP + 5 * SG + 40;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Braço' }, host);
  svg.style.maxWidth = (W * 1.25) + 'px';
  el('rect', { x: LEFT, y: TOP, width: n * FW, height: 5 * SG, fill: 'var(--wood)' }, svg);
  for (let i = 0; i <= n; i++) {
    const nut = from === 1 && i === 0;
    el('line', { x1: LEFT + i * FW, x2: LEFT + i * FW, y1: TOP, y2: TOP + 5 * SG,
      stroke: nut ? 'var(--nut)' : 'var(--fret)', 'stroke-width': nut ? 5 : 2 }, svg);
  }
  const dots = [3, 5, 7, 9, 15, 17, 19, 21];
  for (let f = from; f <= to; f++) {
    const cx = LEFT + (f - from + 0.5) * FW, cy = TOP + 2.5 * SG;
    if (dots.includes(f)) el('circle', { cx, cy, r: 6, fill: 'var(--inlay)', opacity: .5 }, svg);
    if (f === 12 || f === 24) [-1, 1].forEach(d => el('circle', { cx, cy: cy + d * SG, r: 6, fill: 'var(--inlay)', opacity: .5 }, svg));
    el('text', { x: cx, y: H - 12, 'text-anchor': 'middle', fill: 'var(--mut)', 'font-size': 14 }, svg).textContent = f;
  }
  for (let row = 0; row < 6; row++) {
    const s = 5 - row, y = TOP + row * SG;
    el('line', { x1: from === 1 ? LEFT - 30 : LEFT, x2: LEFT + n * FW, y1: y, y2: y, stroke: 'var(--string)', 'stroke-width': 1 + (5 - s) * 0.4 }, svg);
    if (o.exact && from === 1 && o.exact[s] < 0)
      el('text', { x: LEFT - 28, y: y + 6, 'text-anchor': 'middle', fill: 'var(--mute-x)', 'font-size': 20, 'font-weight': 700 }, svg).textContent = '×';
    for (let f = from === 1 ? 0 : from; f <= to; f++) {
      const nt = noteAt(s, f);
      let on, hi = false, fill, op = 1;
      if (o.exact) {
        if (o.exact[s] !== f) continue;
        on = true; fill = nt === o.rootPc ? '#f59e0b' : '#4ade80';
      } else {
        const mk = o.mark && o.mark.has(s + ',' + f); // nota marcada (a que está tocando na tablatura)
        on = o.inScale.has(nt) || mk;
        hi = o.hl ? o.hl.includes(nt) : mk;
        if (!on && !hi && !o.all) continue;
        const isRoot = nt === o.rootPc && (!o.hl || hi);
        fill = isRoot ? '#f59e0b' : hi ? '#4ade80' : on ? '#38bdf8' : 'var(--off)';
        op = o.hl && !hi ? .25 : on ? 1 : .8;
        if ((o.range && (f < o.range[0] || f > o.range[1])) || (o.only && !o.only.has(s + ',' + f))) op = Math.min(op, .14); // fora da parte do braço escolhida: apagada
      }
      const cx = f === 0 ? LEFT - 28 : LEFT + (f - from + 0.5) * FW;
      const m = midiAt(s, f), sf = s + ',' + f;
      el('circle', { cx, cy: y, r: 15, fill, opacity: op, class: 'nt', 'data-m': m, 'data-sf': sf }, svg);
      el('text', { x: cx, y: y + 5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, class: 'nt', 'data-m': m, 'data-sf': sf,
        fill: on ? '#0f172a' : 'var(--mut)' }, svg).textContent = o.hide && !o.revealed.has(sf) ? '' : (o.names && o.names.get(nt)) || nn(nt);
    }
  }
}
// o braço sempre inteiro (24 casas) numa linha só, em todas as telas; em tela estreita rola para o lado
function drawBoard(host, _frets, o) {
  host.innerHTML = '';
  host.onclick = e => {
    const m = e.target.getAttribute && e.target.getAttribute('data-m');
    if (!m) return;
    playNote(+m);
    if (o.onReveal) o.onReveal(e.target.getAttribute('data-sf'));
    if (o.onPick) o.onPick(e.target.getAttribute('data-sf')); // editor de tablatura: tocar numa casa põe a nota
  };
  drawRow(host, 1, 24, o);
}

/* ---------- diagrama de acorde ---------- */
function chordSvg(v, rootPc, names) {
  const X0 = 40, DX = 18, TOP = 34, DY = 24, W = 150, H = 176;
  const wrap = document.createElement('div');
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}` }, wrap);
  const base = v.maxF <= 4 ? 1 : v.minF;
  for (let r = 0; r <= 5; r++)
    el('line', { x1: X0, x2: X0 + 5 * DX, y1: TOP + r * DY, y2: TOP + r * DY,
      stroke: r === 0 && base === 1 ? 'var(--nut)' : 'var(--grid)', 'stroke-width': r === 0 && base === 1 ? 5 : 1.5 }, svg);
  for (let s = 0; s < 6; s++)
    el('line', { x1: X0 + s * DX, x2: X0 + s * DX, y1: TOP, y2: TOP + 5 * DY, stroke: 'var(--string)', 'stroke-width': 1 + (5 - s) * 0.25 }, svg);
  if (base > 1) el('text', { x: 4, y: TOP + DY * 0.65, fill: 'var(--fg)', 'font-size': 14, 'font-weight': 700 }, svg).textContent = base + 'ª';
  v.frets.forEach((f, s) => {
    const x = X0 + s * DX;
    if (f < 0) el('text', { x, y: 24, 'text-anchor': 'middle', fill: 'var(--mute-x)', 'font-size': 16, 'font-weight': 700 }, svg).textContent = '×';
    else if (f === 0) el('circle', { cx: x, cy: 19, r: 5, fill: 'none', stroke: 'var(--fg)', 'stroke-width': 1.8 }, svg);
  });
  if (v.barre) {
    const row = v.minF - base;
    const y = TOP + row * DY + DY / 2;
    el('rect', { x: X0 + v.barreFrom * DX - 8, y: y - 8, width: (v.barreTo - v.barreFrom) * DX + 16, height: 16, rx: 8, fill: '#38bdf8' }, svg);
  }
  v.frets.forEach((f, s) => {
    if (f <= 0) return;
    const nt = noteAt(s, f), isRoot = nt === rootPc;
    const cx = X0 + s * DX, cy = TOP + (f - base) * DY + DY / 2;
    el('circle', { cx, cy, r: 8.5, fill: isRoot ? '#f59e0b' : '#38bdf8' }, svg);
    el('text', { x: cx, y: cy + 3.5, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: '#0f172a' }, svg).textContent = (names && names.get(nt)) || nn(nt);
  });
  return wrap.innerHTML;
}

/* ---------- cartões de formas (Guitarra / Progressões) ---------- */
function positionCards(box, list, rootPc, names, sel, onPick) {
  box.innerHTML = list.map((v, i) =>
    `<button type="button" class="vc ${sel === i ? 'active' : ''}" data-i="${i}">${chordSvg(v, rootPc, names)}` +
    `<small>${v.minF > 0 ? 'Casa ' + v.minF : 'Posição aberta'}${v.shape ? ' · forma de ' + v.shape : ''}</small>` +
    (v.label ? `<span class="tag">${v.label}</span>` : '') + (v.barre ? '<span class="tag">pestana</span>' : '') + '</button>').join('');
  box.querySelectorAll('.vc').forEach(b => b.onclick = () => {
    const i = +b.dataset.i, next = sel === i ? null : i;
    if (next !== null) strum(list[next].frets);
    onPick(next);
  });
}
const howTo = (v, names) => '<ol class="str">' + v.frets.map((f, s) =>
  `<li>${STRING_NAMES[s]}: ${f < 0 ? 'não tocar' : f === 0 ? `solta (${names.get(noteAt(s, 0))})` : `casa ${f} (${names.get(noteAt(s, f))})`}</li>`).join('') + '</ol>';
const labelMap = (pcs, names, t, mode) => nameMap(pcs, mode === 'iv' ? intervalNames(t) : names);
const rootButtons = (box, cur, onPick) => {
  box.innerHTML = Array.from({ length: 12 }, (_, i) => `<button type="button" data-p="${i}" class="${i === cur ? 'on' : ''}">${dual(i)}</button>`).join('');
  box.querySelectorAll('button').forEach(b => b.onclick = () => onPick(+b.dataset.p));
};

/* ---------- ABA GUITARRA ---------- */
const G_INFO = {
  pow: 'Power chord: só a nota base e a quinta (às vezes a oitava por cima). Não é maior nem menor, por isso soa forte e "neutro". É o acorde do rock e do metal, quase sempre com distorção. O mesmo desenho anda pelo braço inteiro.',
  tri: 'Tríade: o acorde em só 3 cordas. Guitarristas usam muito nas cordas agudas para fazer uma base mais leve ou dividir com outro violão. Cada desenho tem uma nota diferente embaixo (fundamental, 1ª ou 2ª inversão).',
};
function renderGuitarra() {
  const g = state.g;
  ['gtriL', 'gsetL'].forEach(id => $(id).hidden = g.kind !== 'tri');
  $('gextL').hidden = g.kind !== 'ext';
  const type = g.kind === 'pow' ? '5' : g.kind === 'tri' ? g.tri : g.ext, t = CHORD_TYPES[type];
  const cn = spelledChord(g.root, t.iv, state.sharps, t.letters), pcs = t.iv.map(i => (g.root + i) % 12);
  const names = nameMap(pcs, cn), shown = labelMap(pcs, cn, t, g.labels);
  const list = g.kind === 'pow' ? powerChords(g.root)
    : g.kind === 'tri' ? stringSetTriads(g.root, t.iv, g.set.split(',').map(Number))
    : neckPositions(g.root, type, t.iv);
  rootButtons($('gRoots'), g.root, p => { g.root = p; g.pos = null; g.limit = 0; renderGuitarra(); });
  $('gInfo').innerHTML = `<p><b>${cn[0]}${t.suffix}</b> — ${ptOf(cn[0])}, ${t.label.toLowerCase()}</p>` +
    `<p>Notas: <b>${cn.join(' - ')}</b> &nbsp;(${intervalNames(t).join(' - ')})</p><p>${G_INFO[g.kind] || t.desc}</p>` +
    `<p>${list.length} formas pelo braço, da casa mais baixa para a mais alta.</p><p>${playBtn('gPlay', 'Ouvir')}</p>`;
  const lim = g.limit || POS_PAGE, page = list.slice(0, Math.max(lim, g.pos !== null ? g.pos + 1 : 0));
  positionCards($('gPositions'), page, g.root, shown, g.pos, i => { g.pos = i; renderGuitarra(); });
  $('gMore').innerHTML = (list.length > page.length ? `<span class="hint">${page.length} de ${list.length}</span><button type="button" class="link" id="gMoreB">Ver mais</button>` : '') +
    (page.length > POS_PAGE ? '<button type="button" class="link" id="gLessB">Ver menos</button>' : '');
  if ($('gMoreB')) $('gMoreB').onclick = () => { g.limit = lim + POS_PAGE; renderGuitarra(); };
  if ($('gLessB')) $('gLessB').onclick = () => { g.limit = POS_PAGE; if (g.pos !== null && g.pos >= POS_PAGE) g.pos = null; renderGuitarra(); $('gPositions').scrollIntoView(); tabJump = true; };
  const v = g.pos !== null ? list[g.pos] : null;
  $('gPlay').onclick = () => strumV(v || list[0]);
  $('gSel').innerHTML = v ? `<p><b>Como tocar:</b></p>${howTo(v, names)}<p>Toque na forma de novo para ver todas as posições.</p>`
    : ''; $('gSel').hidden = !v; // fica embaixo do braço, só com uma forma escolhida
  drawBoard($('board4'), 24, { inScale: new Set(pcs), names: shown, rootPc: g.root, all: false, exact: v ? v.frets : null });
}

/* ---------- ABA PROGRESSÕES ---------- */
// progressões criadas pelo usuário, guardadas neste aparelho
const MY_KEY = 'myProgs', MAX_ITEMS = 64;
const validProg = m => m && typeof m.name === 'string' && Number.isInteger(m.key) && m.key >= 0 && m.key < 12 && (m.mode === 'maior' || m.mode === 'menor') &&
  Array.isArray(m.items) && m.items.every(x => x && Number.isInteger(x.o) && x.o >= 0 && x.o < 12 && x.t in CHORD_TYPES);
let myProgs = [];
try { const v = JSON.parse(localStorage.getItem(MY_KEY) || '[]'); if (Array.isArray(v)) myProgs = v.filter(validProg); } catch {}
// com conta, a lista também vai para o servidor (syncMine); `local` = só este aparelho
const saveMine = local => { if (!local) syncMine(); try { localStorage.setItem(MY_KEY, JSON.stringify(myProgs)); return true; } catch { return false; } };
const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const setSeg = (id, v) => { $(id).value = v; document.querySelectorAll(`#${id} + .seg button`).forEach(b => b.classList.toggle('on', b.dataset.v === v)); };
const STOP_BTN = '<button type="button" class="play stop" id="pPlay"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg><span>Parar</span></button>';

// forma escolhida para cada acorde: nas minhas fica no próprio acorde; nas prontas, guardada à parte. Vale só para o tom em que foi escolhida.
const READY_V_KEY = 'progVoices';
let readyVoices = {};
try { const v = JSON.parse(localStorage.getItem(READY_V_KEY) || '{}'); if (v && typeof v === 'object') readyVoices = v; } catch {}
const posFilter = () => { const p = state.p; return { region: 'all', open: p.fOpen || 'any', barre: p.fBarre || 'any', bass: 'any', min: +p.fMin || 0 }; };
const progRegKey = () => { const p = state.p; return p.ed ? 'ed' : `${p.src}|${p.src === 'mine' ? p.mine : p.mode + p.idx}|${p.key}`; };
function voiceSlot(i) {
  const p = state.p, items = p.ed ? p.ed.items : p.src === 'mine' && myProgs[p.mine] ? myProgs[p.mine].items : null;
  if (items) return {
    // a forma escolhida vale para o tom e o tipo de desenho em que foi escolhida
    get: () => items[i] && items[i].fk === p.key && (items[i].fd || 'normal') === (p.kind || 'normal') ? items[i].f : null,
    set: f => {
      if (f) { items[i].f = f; items[i].fk = p.key; if (p.kind && p.kind !== 'normal') items[i].fd = p.kind; else delete items[i].fd; }
      else { delete items[i].f; delete items[i].fk; delete items[i].fd; }
      if (!p.ed) saveMine();
    },
  };
  const k = `${p.mode}|${PROGRESSIONS[p.mode][p.idx].name}|${p.key}|${i}` + (p.kind && p.kind !== 'normal' ? '|' + p.kind : '');
  return {
    get: () => readyVoices[k] || null,
    set: f => {
      if (f) readyVoices[k] = f; else delete readyVoices[k];
      try { localStorage.setItem(READY_V_KEY, JSON.stringify(readyVoices)); } catch {}
    },
  };
}
const posMemo = {};
const POS_PAGE = 12;
// tipo de desenho em Progressões: normal, power chord (rock) ou tríade (3 cordas), como na tela Guitarra
const TRI_SETS = [[5, 4, 3], [4, 3, 2], [3, 2, 1], [2, 1, 0]];
const triadsOf = (rootPc, iv) => {
  const core = iv.slice(0, 3); // nota base, terça (ou 2ª/4ª) e quinta
  if (new Set(core.map(i => i % 12)).size < 3) return powerChords(rootPc);
  return TRI_SETS.flatMap(st => stringSetTriads(rootPc, core, st)).sort((a, b) => a.minF - b.minF || a.maxF - b.maxF);
};
// power chord só serve em acorde com quinta justa; diminuto e aumentado ficam como tríade (B5 no lugar de B° tocaria F#, fora do tom)
const powOk = type => CHORD_TYPES[type].iv.includes(7);
const chordPositions = c => {
  const kind = state.p.kind || 'normal', k = kind + ':' + c.rootPc + ':' + c.type;
  return posMemo[k] || (posMemo[k] =
    (kind === 'pow' && powOk(c.type)) || c.type === '5' ? powerChords(c.rootPc)
    : kind === 'pow' ? triadsOf(c.rootPc, CHORD_TYPES[c.type].iv) // power chord usa só 2 ou 3 cordas: o gerador comum não acha
    : kind === 'tri' ? triadsOf(c.rootPc, CHORD_TYPES[c.type].iv)
    : allPositions(c.rootPc, c.type, CHORD_TYPES[c.type].iv));
};

function stopProg() { if (state.p.playing) { stopAll(); state.p.playing = false; } }
function curProg() {
  const p = state.p;
  if (p.ed) return { name: p.ed.name.trim() || 'Nova progressão', desc: '', mine: true, chords: customChords(p.key, p.mode, p.ed.items, state.sharps) };
  const m = p.src === 'mine' && myProgs[p.mine];
  if (m) return { name: m.name, desc: 'Progressão criada por você.', mine: true, chords: customChords(p.key, p.mode, m.items, state.sharps) };
  p.src = 'ready';
  const list = PROGRESSIONS[p.mode];
  if (p.idx >= list.length) p.idx = 0;
  const pr = list[p.idx], nick = progNick(pr);
  return { name: (nick ? nick + ': ' : '') + progRoman(pr), desc: pr.desc, chords: progressionChords(p.key, p.mode, pr, state.sharps) };
}
// os acordes da sequência, um ao lado do outro, cada um com o desenho de como tocar
const seqCards = (chords, step) => '<div class="pseq">' + chords.map((x, i) => {
  const v = x.v;
  return `<button type="button" class="pc${i === step ? ' on' : ''}${x.inField === false ? ' out' : ''}" data-i="${i}" aria-label="${i + 1}º acorde: ${x.name}">` +
    `<span class="pn">${i + 1}º</span><b>${x.name}</b><small>${x.roman}</small>${v ? chordSvg(v, x.rootPc, nameMap(x.pcs, x.names)) : ''}</button>`;
}).join('') + '</div>';

// entrar ou sair da montagem muda muito a altura da página: vai direto ao ponto certo, sem o pulo
// nas formas do acorde: se a lista encolher, a sobra fica no fim da página, nunca no meio
const posHold = () => {
  const more = $('pPosMore'), top = $('pPosTools').getBoundingClientRect().top;
  renderProgressoes();
  more.style.paddingBottom = '';
  const delta = $('pPosTools').getBoundingClientRect().top - top;
  const lack = scrollY + delta + innerHeight - document.documentElement.scrollHeight;
  if (lack > 0) more.style.paddingBottom = lack + 'px';
  tabJump = true; scrollBy(0, delta);
};
const jumpTo = id => { tabJump = true; $(id).scrollIntoView(); };

// o tom e o modo ficam dentro do quadro de criar enquanto se monta a progressão
const pTop = $('pTop'), pTopHome = $('pTopHome');
// lista das progressões prontas, com filtro de estilo e busca (nome, explicação ou acordes)
const fold = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[–-]/g, ' ').replace(/\s+/g, ' ').trim();
const squeeze = list => {
  const out = [];
  list.forEach(x => { const l = out[out.length - 1]; if (l && l.x === x) l.n++; else out.push({ x, n: 1 }); });
  return out.map(o => o.n > 1 ? `${o.x} ×${o.n}` : o.x).join(list.length > 6 ? ' · ' : ' – ');
};
function renderPList() {
  const p = state.p, q = fold($('pSearch').value || '');
  // só os estilos que têm progressão neste modo (maior ou menor)
  const styles = PROG_STYLES.filter(([k]) => !k || PROGRESSIONS[p.mode].some(pr => (pr.tags || []).includes(k)));
  if (!styles.some(([k]) => k === (p.style || ''))) p.style = '';
  $('pStyles').innerHTML = styles.map(([k, t]) => `<button type="button" class="${(p.style || '') === k ? 'on' : ''}" data-k="${k}">${t}</button>`).join('');
  $('pStyles').querySelectorAll('button').forEach(b => b.onclick = () => { p.style = b.dataset.k; renderPList(); });
  const cards = PROGRESSIONS[p.mode].map((pr, i) => {
    if (p.style && !(pr.tags || []).includes(p.style)) return '';
    const ch = progressionChords(p.key, p.mode, pr, state.sharps), names = ch.map(c => c.name);
    if (q && !fold([pr.name, pr.desc, ...names, ...ch.map(c => c.roman)].join(' ')).includes(q)) return '';
    // cartão sempre do mesmo tamanho: uma linha para os graus e uma para os acordes; repetições viram "×4"
    const roman = squeeze(pr.chords.map(c => c[3])), seq = squeeze(names), nick = progNick(pr);
    return `<button type="button" class="pcard ${p.src === 'ready' && i === p.idx ? 'active' : ''}" data-i="${i}" title="${nick ? nick + ': ' : ''}${progRoman(pr)}"><b>${roman}</b><span>${nick ? `<em>${nick}</em> · ` : ''}${seq}</span></button>`;
  }).join('');
  $('pList').innerHTML = cards || '<p class="hint">Nenhuma progressão com essa busca. Troque o estilo para <b>Todas</b> ou apague o que digitou.</p>';
  $('pList').querySelectorAll('.pcard').forEach(b => b.onclick = () => { stopProg(); p.src = 'ready'; p.idx = +b.dataset.i; p.step = 0; p.pos = null; renderProgressoes(); });
}
$('pSearch').addEventListener('input', () => renderPList());

function renderProgressoes() {
  const p = state.p, ed = p.ed, list = PROGRESSIONS[p.mode];
  pTopHome.appendChild(pTop);
  const delArmed = p.delArm; p.delArm = null; // o pedido de excluir só vale se o próximo toque for de novo em excluir
  $('pTomTitle').textContent = ed ? '2º Tom da música' : 'Tom da música';
  $('pTomHint').hidden = !ed;
  $('plabels').closest('label').hidden = !!ed;
  const scale = p.mode === 'maior' ? 'Maior' : 'Menor', keyName = spelledScale(p.key, scale, state.sharps)[0];
  rootButtons($('pKeys'), p.key, k => { stopProg(); p.key = k; p.pos = null; renderProgressoes(); });
  $('pPick').hidden = !!ed;
  $('pEditor').hidden = !ed;
  $('tab-progressoes').classList.toggle('editing', !!ed); // montando: quadro de cima e de baixo viram uma caixa só

  // listas: prontas e as minhas
  renderPList();
  // duas listas no mesmo lugar: as prontas ou as minhas (um botão troca)
  if (!p.which) p.which = p.src === 'mine' && myProgs.length ? 'mine' : 'ready';
  if (p.which === 'mine' && !myProgs.length) p.which = 'ready';
  $('pWhich').innerHTML = `<button type="button" data-w="ready" class="${p.which === 'ready' ? 'on' : ''}">Prontas</button>` +
    `<button type="button" data-w="mine" class="${p.which === 'mine' ? 'on' : ''}">As minhas (${myProgs.length})</button>`;
  $('pWhich').querySelectorAll('button').forEach(b => b.onclick = () => { p.which = b.dataset.w; renderProgressoes(); });
  $('pReady').hidden = p.which !== 'ready';
  $('pMine').hidden = p.which !== 'mine';
  $('pMine').innerHTML = (myProgs.length ? '' : '<p class="hint">Você ainda não criou nenhuma. Toque em <b>+ Criar progressão</b>.</p>') + myProgs.map((m, i) => {
    const ch = customChords(m.key, m.mode, m.items, state.sharps);
    return `<button type="button" class="pcard ${p.src === 'mine' && i === p.mine ? 'active' : ''}" data-i="${i}"><b>${esc(m.name)}</b>` +
      `<span>${ch.slice(0, 12).map(c => c.name).join(' – ')}${ch.length > 12 ? ' …' : ''} · ${ch.length} acorde${ch.length > 1 ? 's' : ''}</span></button>`;
  }).join('');
  $('pMine').querySelectorAll('.pcard[data-i]').forEach(b => b.onclick = () => {
    stopProg(); const m = myProgs[+b.dataset.i];
    p.src = 'mine'; p.mine = +b.dataset.i; p.key = m.key; p.mode = m.mode; setSeg('pmode', m.mode); p.step = 0; p.pos = null; renderProgressoes();
  });
  $('pNew').onclick = () => { stopProg(); p.ed = { id: null, name: '', items: [], root: p.key, msg: '', del: false }; p.step = 0; p.pos = null; renderProgressoes(); jumpTo('pDetail'); };

  const cur = curProg();
  if (ed && p.kind === 'ten') p.kind = 'normal'; // montando, os acordes ficam como ele pôs
  const chords = p.kind === 'ten' ? tensionChords(p.key, p.mode, cur.chords, state.sharps) : cur.chords;
  chords.forEach((x, i) => { const l = chordPositions(x); x.v = findVoicing(l, voiceSlot(i).get()) || (['normal', 'ten'].includes(p.kind || 'normal') ? bestVoicing(x.rootPc, x.type) : l[0]); });
  if (p.step >= chords.length) p.step = Math.max(0, chords.length - 1);
  const c = chords[p.step];
  const playRow = ''; // sem botão de tocar a sequência: tocar num acorde já toca o som
  const outNote = chords.some(x => x.inField === false)
    ? '<p class="hint">Borda tracejada: acorde <b>de fora</b> do campo harmônico do tom. Pode usar à vontade, ele só dá uma cor diferente à música.</p>' : '';
  let html = `<h2>${ed ? 'Montando: ' : ''}${esc(cur.name)} em ${keyName} ${p.mode}</h2>${cur.desc ? `<p>${cur.desc}</p>` : ''}`;
  if (!chords.length) html += '<p><b>Ainda não há acordes.</b> Escolha os acordes logo abaixo: cada um entra no fim da sequência, um ao lado do outro.</p>';
  else {
    html += `<div id="pBoardSlot"></div>${seqCards(chords, p.step)}${outNote}`; // mesma ordem de Escalas: braço, acordes, Tocar tudo em
    if (ed) html += `<div class="eact"><span>Acorde escolhido: <b>${p.step + 1}º — ${c.name}</b></span>` +
      '<button type="button" id="eLeft">← Mover</button><button type="button" id="eRight">Mover →</button>' +
      '<button type="button" id="eDup">Repetir</button><button type="button" id="eRm" class="danger">Tirar</button></div>';
    html += playRow;
    if (chords.length) {
      const rk = progRegKey(), cur = p.allReg && p.allReg.k === rk ? p.allReg.r : '';
      const kind = p.kind || 'normal';
      html += '<div class="roots preg"><b>Desenho:</b> ' + [['normal', 'Normal'], ...(ed ? [] : [['ten', 'Com tensão (jazz)']]), ['pow', 'Power chord (rock)'], ['tri', 'Tríade (3 cordas)']]
        .map(([k, l]) => `<button type="button" data-kind="${k}" class="${k === kind ? 'on' : ''}">${l}</button>`).join('') + '</div>' +
        (kind === 'ten' ? '<p class="hint">Com tensão: cada acorde ganha notas a mais (7ª, 9ª), o som rico do jazz e da bossa. Em C maior, o C vira Cmaj7, o Am vira Am7 e o G (5º acorde do tom) vira G9. Os outros maiores viram maj7. No tom menor, o 5º acorde vira 7(b9) e o 7º vira 7, para não sair do tom.</p>'
          : kind === 'pow' ? '<p class="hint">Power chord: só a nota base e a quinta. Não é maior nem menor, por isso serve para os acordes maiores e menores. Som forte do rock. Diminutos e aumentados não têm essa quinta: ficam como tríade.</p>'
          : kind === 'tri' ? '<p class="hint">Tríade: o acorde em só 3 cordas, som leve. Acordes com sétima ou nona ficam só com as 3 notas principais.</p>' : '');
      html += '<div class="roots preg"><b>Tocar tudo em:</b> ' + [['', 'Normal'], ['1', 'Início (1–4)'], ['2', 'Meio (5–8)'], ['3', 'Agudo (9–12)'], ...REG_HIGH]
        .map(([k, l]) => `<button type="button" data-ar="${k}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('') +
        '</div><p class="hint">Muda a forma de todos os acordes de uma vez para aquela parte do braço.</p>';
    }
    const t = CHORD_TYPES[c.type];
    html += `<p><b>${c.name}</b> (${ptOf(c.rootName)}, ${t.label.toLowerCase()}): notas <b>${c.names.join(' - ')}</b>.</p>`;
  }
  if (cur.mine && !ed) {
    const armed = delArmed === myProgs[p.mine].id;
    html += '<p><button type="button" class="link" id="pEdit">Mudar esta progressão (pôr, tirar ou trocar acordes)</button> ' +
      `<button type="button" class="link danger" id="pDelMine">${armed ? 'Toque de novo para excluir de vez' : 'Excluir esta progressão'}</button></p>`;
  }
  if (!cur.mine && !ed) html += '<p><button type="button" class="link" id="pCustom">Personalizar esta progressão (pôr, tirar ou trocar acordes)</button></p><p class="hint">A pronta continua igual. A sua versão fica guardada em <b>As minhas</b>, no alto da lista.</p>';
  if (!ed && chords.length) html += '<p>' + playBtn('pBase', 'Tocar como base') + ' <span class="hint">Abre a tela Base com esta progressão, no mesmo tom e com as formas que você escolheu.</span></p>';
  const pbb = $('pBoardBox'); $('pEditor').after(pbb); // tira o braço de dentro antes de redesenhar
  $('pDetail').innerHTML = html;
  // tablatura e partitura da progressão: um acorde por compasso, nas formas escolhidas
  $('pScoreBox').hidden = !chords.length || !!ed;
  if (chords.length && !ed) scoreBox($('pScore'), chords.filter(x => x.v).map(x => ({ ...chordEvent(x.v.frets, 4), label: x.name })), { bpm: 90 });
  if ($('pBoardSlot')) $('pBoardSlot').replaceWith(pbb);
  if ($('pBase')) $('pBase').onclick = () => {
    stopProg(); const b = state.b, mine = cur.mine && p.src === 'mine';
    Object.assign(b, { key: p.key, mode: p.mode, src: mine ? 'mine' : 'ready', idx: p.idx, mine: p.mine, which: mine ? 'mine' : 'ready', msg: '',
      link: { key: p.key, mode: p.mode, src: mine ? 'mine' : 'ready', idx: mine ? p.mine : p.idx, ten: p.kind === 'ten', frets: chords.map(x => x.v.frets) } });
    setTab('base'); startBase();
  };

  $('pDetail').querySelectorAll('.pc').forEach(b => b.onclick = () => {
    stopProg(); p.step = +b.dataset.i; p.pos = null; strumV(chords[p.step].v); renderProgressoes();
  });
  $('pDetail').querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { stopProg(); p.kind = b.dataset.kind; p.pos = null; p.posLimit = POS_PAGE; renderProgressoes(); });
  $('pDetail').querySelectorAll('[data-ar]').forEach(b => b.onclick = () => {
    stopProg(); const r = b.dataset.ar; let miss = 0;
    chords.forEach((x, i) => {
      let f = r ? filterVoicings(chordPositions(x), { ...posFilter(), region: r })[0] : null;
      if (r && !f) { miss++; f = nearestInRegion(filterVoicings(chordPositions(x), posFilter()), r); }
      voiceSlot(i).set(f ? f.frets : null);
    });
    p.allReg = { k: progRegKey(), r }; p.pos = null;
    if (ed) ed.msg = miss ? `${miss} acorde(s) não têm forma nessa parte e ficaram na forma mais perto dela.` : '';
    renderProgressoes();
  });
  if ($('pPlay')) $('pPlay').onclick = () => {
    if (p.playing) { stopProg(); renderProgressoes(); return; }
    p.playing = true;
    schedule(chords, chords.length > 6 ? 1300 : 1700, (x, i) => {
      p.step = i; p.pos = null; strumV(x.v); keepScroll(renderProgressoes);
    }, () => { p.playing = false; keepScroll(renderProgressoes); });
    renderProgressoes();
  };
  if ($('pDelMine')) $('pDelMine').onclick = () => {
    const id = myProgs[p.mine].id;
    if (delArmed !== id) { p.delArm = id; renderProgressoes(); return; } // pede dois toques para evitar engano
    stopProg(); myProgs = myProgs.filter(m => m.id !== id); saveMine();
    p.src = 'ready'; p.step = 0; p.pos = null; renderProgressoes(); jumpTo('pDetail');
  };
  if ($('pCustom')) $('pCustom').onclick = () => {
    stopProg();
    const items = itemsFromChords(p.key, chords, p.mode).map((x, i) => { const f = voiceSlot(i).get(); return f ? { ...x, f, fk: p.key, ...(p.kind && p.kind !== 'normal' ? { fd: p.kind } : {}) } : x; });
    p.ed = { id: null, name: `${p.src === 'ready' ? (progNick(PROGRESSIONS[p.mode][p.idx]) || progRoman(PROGRESSIONS[p.mode][p.idx])) : cur.name} (minha)`.slice(0, 40), items, root: p.key, msg: '', del: false }; p.step = 0; p.pos = null;
    renderProgressoes(); jumpTo('pDetail');
  };
  if ($('pEdit')) $('pEdit').onclick = () => {
    stopProg(); const m = myProgs[p.mine];
    p.ed = { id: m.id, name: m.name, items: m.items.map(x => ({ ...x })), root: p.key, msg: '', del: false }; renderProgressoes(); jumpTo('pDetail');
  };
  if (ed) renderEditor(chords, keyName, scale);
  else $('pEditor').innerHTML = '';

  const show = !!c;
  ['pBoardBox', 'pPositions', 'pPosHint', 'pPosTools', 'pPosMore'].forEach(id => $(id).hidden = !show);
  $('pPosTitle').hidden = !show;
  if (!show) return;
  const t = CHORD_TYPES[c.type], shown = labelMap(c.pcs, c.names, t, p.labels);
  const pos = chordPositions(c), slot = voiceSlot(p.step), v = findVoicing(pos, slot.get());
    $('pPosTitle').textContent = `Trocar a forma de ${c.name} (casas 0 a 24)`;
  $('pPosHint').innerHTML = v
    ? `<b>${c.name} agora usa a forma da ${v.minF > 0 ? 'casa ' + v.minF : 'posição aberta'}</b> nesta progressão, neste tom. Toque nela de novo para voltar à forma normal.`
    : `Toque numa forma: ela passa a ser a usada no ${p.step + 1}º acorde e a tela sobe até o braço para você ver onde fica. A escolha fica guardada.`;
  // região e "ver mais": a lista pode ter dezenas de formas
  const chordId = c.rootPc + ':' + c.type;
  if (p.posChord !== chordId) { p.posChord = chordId; p.posLimit = POS_PAGE; }
  const region = p.posRegion || 'all';
  const found = filterVoicings(pos, { ...posFilter(), region });
  // mais filtros (como na tela Acordes): cordas soltas, pestana e quantas cordas soam
  const fl = [['fOpen', 'Cordas soltas', [['any', 'Tanto faz'], ['without', 'Sem'], ['with', 'Com']]],
    ['fBarre', 'Pestana', [['any', 'Tanto faz'], ['without', 'Sem'], ['with', 'Com']]],
    ['fMin', 'Cordas que soam', [['0', 'Qualquer'], ['4', '4 ou mais'], ['5', '5 ou mais'], ['6', 'Todas as 6']]]];
  $('pFilt').innerHTML = fl.map(([k, t, opts]) => `<div class="roots preg"><b>${t}:</b> ` +
    opts.map(([v, l]) => `<button type="button" data-fk="${k}" data-fv="${v}" class="${(p[k] || opts[0][0]) === v ? 'on' : ''}">${l}</button>`).join('') + '</div>').join('') +
    '<p class="hint">Valem para esta lista e para <b>Tocar tudo em</b>.</p>';
  $('pFilt').querySelectorAll('button').forEach(b => b.onclick = () => { p[b.dataset.fk] = b.dataset.fv; p.posLimit = POS_PAGE; posHold(); });
  const nAct = ['fOpen', 'fBarre'].filter(k => p[k] && p[k] !== 'any').length + (+p.fMin ? 1 : 0);
  $('pFiltSum').textContent = nAct ? `Mais filtros (${nAct} ligado${nAct > 1 ? 's' : ''})` : 'Mais filtros';
  let page = found.slice(0, p.posLimit);
  if (v && !page.includes(v) && found.includes(v)) page = [v, ...page.slice(0, -1)]; // a forma escolhida sempre aparece
  $('pPosTools').innerHTML = '<b>Parte do braço:</b> ' + [['all', 'Todas'], ['1', 'Início (1–4)'], ['2', 'Meio (5–8)'], ['3', 'Agudo (9–12)'], ...REG_HIGH]
    .map(([k, l]) => `<button type="button" data-r="${k}" class="${k === region ? 'on' : ''}">${l}</button>`).join('');
  $('pPosTools').querySelectorAll('button').forEach(b => b.onclick = () => {
    p.posRegion = b.dataset.r; p.posLimit = POS_PAGE; posHold();
  });
  if (v && !found.includes(v)) $('pPosHint').innerHTML += ' A forma escolhida fica em outra parte do braço: toque em <b>Todas</b> para vê-la.';
  positionCards($('pPositions'), page, c.rootPc, shown, v ? page.indexOf(v) : null, i => { slot.set(i === null ? null : page[i].frets); posHold(); if (i !== null) { tabJump = true; $('board3').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  $('pPosMore').innerHTML = !found.length ? `<p>Nenhuma forma de ${c.name} com estes filtros. Escolha outra parte do braço ou mude os filtros.</p>` : '';
  $('pPosMoreTop').innerHTML = (found.length ? `<span class="hint">${page.length} de ${found.length}</span>` : '') +
    (found.length > p.posLimit ? '<button type="button" class="link" id="pMoreF">Ver mais</button>' : '') +
    (p.posLimit > POS_PAGE ? '<button type="button" class="link" id="pLessF">Ver menos</button>' : '');
  if ($('pMoreF')) $('pMoreF').onclick = () => { p.posLimit += POS_PAGE; posHold(); };
  if ($('pLessF')) $('pLessF').onclick = () => { p.posLimit = POS_PAGE; renderProgressoes(); $('pPosTitle').scrollIntoView(); tabJump = true; };
  drawBoard($('board3'), 24, { inScale: new Set(c.pcs), names: shown, rootPc: c.rootPc, all: false, exact: v ? v.frets : null });
}

// montar / mudar uma progressão própria
function renderEditor(chords, keyName, scale) {
  const p = state.p, ed = p.ed;
  const field = harmonicField(p.key, scale, state.sharps), notes = scaleNotes(p.key, scale);
  const ro = (ed.root - p.key + 12) % 12, types = CHORD_ORDER;
  const byType = customChords(p.key, p.mode, types.map(t => ({ o: ro, t })), state.sharps);
  const cancelArmed = ed.cancel, delAllArmed = ed.del; ed.cancel = ed.del = false; // dois toques só valem em seguida
  const cancelBtn = `<button type="button" class="link danger" data-cancel>${cancelArmed ? 'Toque de novo para cancelar' : ed.id ? 'Cancelar as mudanças' : 'Cancelar progressão'}</button>`;
  const live = `<div class="elive" aria-live="polite"><p class="emsg">${ed.msg}</p></div>`;
  $('pEditor').innerHTML = live +
    `<label class="ename"><span>1º Nome da progressão</span><input id="eName" maxlength="40" placeholder="Ex.: Música da festa" value="${esc(ed.name)}"><small class="hint">Escreva um nome para achar depois. Se deixar vazio, o aplicativo dá um nome sozinho.</small></label>` +
    '<div id="eTom"></div>' +
    `<h3><b>3º</b> Pôr acorde — jeito rápido</h3><p class="hint">São os acordes do campo harmônico de ${keyName} ${p.mode}: todos combinam com o tom. Toque num e ele entra no fim da sequência.</p>` +
    `<div class="roots efield">${field.map((f, i) => `<button type="button" data-o="${(notes[i] - p.key + 12) % 12}" data-t="${f.type}"><b>${f.chord}</b><small>${f.roman}</small></button>`).join('')}</div>` +
    '<h3>Ou pôr qualquer acorde</h3><p class="hint">Primeiro toque na nota. Depois toque no tipo: o acorde entra no fim da sequência.</p>' +
    '<div class="roots" id="eRoots"></div>' +
    `<div class="etypes">${byType.map((x, i) => `<button type="button" data-t="${types[i]}"><b>${x.name}</b><small>${CHORD_TYPES[types[i]].label}</small></button>`).join('')}</div>` +
    '<h3><b>4º</b> Confira a sequência</h3><p class="hint">Ela aparece lá em cima, na ordem da música. Toque num acorde para ouvir e para mover, repetir ou tirar.</p>' +
    '<h3><b>5º</b> Guarde</h3><p class="hint">Depois de guardar, ela fica em <b>As minhas</b>, no alto da lista, para abrir quando quiser.</p>' +
    '<div class="dlg-actions"><button type="button" class="play" id="eSave">Guardar a progressão</button>' + cancelBtn +
    (ed.id ? `<button type="button" class="link danger" id="eDelAll">${delAllArmed ? 'Toque de novo para apagar de vez' : 'Apagar esta progressão'}</button>` : '') + '</div>';
  $('eTom').appendChild(pTop);
  $('eName').oninput = e => { ed.name = e.target.value; };
  rootButtons($('eRoots'), ed.root, r => { ed.root = r; ed.msg = `Agora toque no tipo de acorde de ${dual(r)}, nos botões logo abaixo das notas.`; renderProgressoes(); });
  const add = (o, t) => {
    stopProg();
    if (ed.items.length >= MAX_ITEMS) { ed.msg = `O limite é de ${MAX_ITEMS} acordes.`; renderProgressoes(); return; }
    ed.items.push({ o, t }); ed.msg = `✓ ${customChords(p.key, p.mode, [{ o, t }], state.sharps)[0].name} entrou como ${ed.items.length}º acorde.`; p.step = ed.items.length - 1; p.pos = null;
    strumV(bestVoicing((p.key + o) % 12, t));
    // a sequência cresce: mantém o quadro dos acordes parado sob o dedo
    const top = $('pEditor').getBoundingClientRect().top;
    renderProgressoes();
    tabJump = true; scrollBy(0, $('pEditor').getBoundingClientRect().top - top);
  };
  $('pEditor').querySelectorAll('.efield button').forEach(b => b.onclick = () => add(+b.dataset.o, b.dataset.t));
  $('pEditor').querySelectorAll('.etypes button').forEach(b => b.onclick = () => add(ro, b.dataset.t));
  const move = d => { const i = p.step, j = i + d; if (j < 0 || j >= ed.items.length) return; [ed.items[i], ed.items[j]] = [ed.items[j], ed.items[i]]; p.step = j; };
  if (chords.length) {
    $('eLeft').onclick = () => { stopProg(); move(-1); renderProgressoes(); };
    $('eRight').onclick = () => { stopProg(); move(1); renderProgressoes(); };
    $('eDup').onclick = () => { if (ed.items.length >= MAX_ITEMS) return; stopProg(); ed.items.splice(p.step + 1, 0, { ...ed.items[p.step] }); p.step++; renderProgressoes(); };
    $('eRm').onclick = () => { stopProg(); ed.items.splice(p.step, 1); p.step = Math.max(0, p.step - 1); p.pos = null; renderProgressoes(); };
  }
  $('eSave').onclick = () => {
    stopProg();
    if (!ed.items.length) { ed.msg = 'Coloque pelo menos um acorde antes de guardar.'; renderProgressoes(); return; }
    const name = ed.name.trim() || `Minha progressão ${myProgs.length + 1}`;
    const rec = { id: ed.id || Date.now().toString(36), name, key: p.key, mode: p.mode, items: ed.items };
    const i = ed.id ? myProgs.findIndex(m => m.id === ed.id) : -1;
    if (i >= 0) myProgs[i] = rec; else myProgs.push(rec);
    if (!saveMine()) { ed.id = rec.id; ed.msg = 'Não consegui guardar neste aparelho. Tente de novo; se continuar, a memória do navegador pode estar cheia.'; renderProgressoes(); return; }
    p.ed = null; p.src = 'mine'; p.which = 'mine'; p.mine = i >= 0 ? i : myProgs.length - 1; p.pos = null;
    renderProgressoes(); jumpTo('pDetail');
  };
  document.querySelectorAll('#tab-progressoes [data-cancel]').forEach(b => b.onclick = () => {
    if (ed.items.length && !cancelArmed) { ed.cancel = true; renderProgressoes(); return; } // pede dois toques para não perder o que já montou
    stopProg(); p.ed = null; p.pos = null; renderProgressoes(); jumpTo('pDetail');
  });
  if ($('eDelAll')) $('eDelAll').onclick = () => {
    if (!delAllArmed) { ed.del = true; renderProgressoes(); return; }
    stopProg(); myProgs = myProgs.filter(m => m.id !== ed.id); saveMine();
    p.ed = null; p.src = 'ready'; p.step = 0; p.pos = null; renderProgressoes(); jumpTo('pDetail');
  };
}


/* ---------- ABA BASE (backing track) ---------- */
const BPMS = [[60, 'Lento'], [80, 'Médio'], [100, 'Animado'], [120, 'Rápido']];
state.b = { key: 0, mode: 'maior', src: 'ready', idx: 0, mine: 0, which: 'ready', style: '', bpm: 100, groove: 'pop', mix: { drums: true, bass: true, comp: true }, bars: 1, hide: false, playing: false, pausada: false, player: null, link: null, msg: '' };
function stopBase() {
  const b = state.b;
  if (b.player) { b.player.stop(); b.player = null; }
  const was = b.playing; b.playing = false; b.pausada = false; b.mudo = false;
  if (was && state.tab === 'base') renderBase();
  nowBar();
}
function baseChords() {
  const b = state.b;
  let chords, name, items = null;
  const m = b.src === 'mine' && myProgs[b.mine];
  if (m) { items = m.items; name = m.name; chords = customChords(b.key, b.mode, items, state.sharps); }
  else {
    b.src = 'ready';
    const list = PROGRESSIONS[b.mode]; if (b.idx >= list.length) b.idx = 0;
    const pr = list[b.idx], nick = progNick(pr);
    name = (nick ? nick + ': ' : '') + progRoman(pr);
    chords = progressionChords(b.key, b.mode, pr, state.sharps);
  }
  const L = b.link, lk = L && L.key === b.key && L.mode === b.mode && L.src === b.src && L.idx === (b.src === 'mine' ? b.mine : b.idx);
  if (lk && L.ten) chords = tensionChords(b.key, b.mode, chords, state.sharps);
  chords.forEach((x, i) => {
    const saved = items && items[i].f && items[i].fk === b.key && !items[i].fd ? items[i].f : null; // forma que você escolheu em Progressões
    const f = lk && L.frets[i] ? L.frets[i] : saved;
    x.v = f ? (findVoicing(allPositions(x.rootPc, x.type, CHORD_TYPES[x.type].iv), f) || shapeOf(f)) : bestVoicing(x.rootPc, x.type);
    // Tocar tudo em: todas as formas naquela parte do braço (sem forma lá, a mais perto)
    if (b.reg) {
      const all = allPositions(x.rootPc, x.type, CHORD_TYPES[x.type].iv);
      x.v = filterVoicings(all, { region: b.reg, open: 'any', barre: 'any', bass: 'any', min: 0 })[0] || nearestInRegion(all, b.reg) || x.v;
    }
  });
  b.shown = chords;
  return { name, chords };
}
function startBase() {
  const b = state.b;
  // gravação tocando: a base anda junto, sem som, só para mostrar os acordes (Agora / Em seguida)
  const a = $('rxAudio'), mudo = !!(a && !a.paused && !a.ended);
  if (!mudo && !soundOn()) { b.msg = 'O som está desligado. Toque no alto-falante no alto da tela para ligar.'; renderBase(); return; }
  if (b.player) b.player.stop();
  stopProg(); // uma coisa com som por vez: a barra embaixo mostra a gravação
  const { chords, name } = baseChords();
  b.msg = ''; b.cur = 0; b.nome = name; b.played = true;
  b.player = createPlayer({ chords: chords.map(c => ({ frets: c.v.frets, rootPc: c.rootPc, iv: CHORD_TYPES[c.type].iv })), bpm: b.bpm, bars: b.bars, groove: b.groove, mix: mudo ? { drums: false, bass: false, comp: false } : b.mix, onBeat: paintBeat });
  b.playing = true; b.pausada = false; b.mudo = mudo; if (!mudo) state.nb = 'base'; b.player.start();
  renderBase();
}
// desenho do acorde da vez, prévia do próximo e braço (só quando os acordes estão à mostra)
function paintVis(i) {
  const b = state.b, ch = b.shown;
  if (b.hide || !ch || !$('bBoard')) return;
  const c = ch[i] || ch[0], n = ch[(i + 1) % ch.length], nm = x => nameMap(x.pcs, x.names);
  $('bNow').innerHTML = `<b>${c.name}</b>` + chordSvg(c.v, c.rootPc, nm(c));
  $('bNext').innerHTML = `<b>${n.name}</b>` + chordSvg(n.v, n.rootPc, nm(n));
  drawBoard($('bBoard'), 24, { inScale: new Set(c.pcs), names: nm(c), rootPc: c.rootPc, all: false, exact: c.v.frets, oneRow: true });
}
function paintBeat(info) {
  if (state.tab !== 'base') return;
  if (info.chord !== state.b.cur) { state.b.cur = info.chord; paintVis(info.chord); }
  document.querySelectorAll('#bPlayer .bchip').forEach((c, i) => c.classList.toggle('on', i === info.chord));
  document.querySelectorAll('#bPlayer .bbeats i').forEach((d, i) => d.classList.toggle('on', i === info.beat));
}
// mudou o tom, a progressão ou o andamento: se estava tocando, recomeça já com o novo
const baseChanged = () => { const was = state.b.playing; if (was) startBase(); else renderBase(); };
function renderBase() {
  const b = state.b;
  // duas fontes: a base do próprio app (sintetizada) ou as gravações que você guardou
  $('bSrc').innerHTML = [['app', 'Base do app'], ['rec', 'Minhas gravações']].map(([k, l]) => `<button type="button" data-src="${k}" class="${(b.fonte || 'app') === k ? 'on' : ''}">${l}</button>`).join('');
  $('bSrc').querySelectorAll('button').forEach(x => x.onclick = () => { b.fonte = x.dataset.src; renderBase(); nowBar(); }); // o que está tocando continua (a barra embaixo mostra)
  $('bSynth').hidden = b.fonte === 'rec'; $('bRec').hidden = b.fonte !== 'rec';
  if (b.fonte === 'rec') { renderRec(); return; }
  const { name, chords } = baseChords();
  const keyName = spelledScale(b.key, b.mode === 'maior' ? 'Maior' : 'Menor', state.sharps)[0];
  rootButtons($('bKeys'), b.key, k => { b.key = k; b.link = null; baseChanged(); });
  const seg = (arr, cur, attr) => arr.map(([v, l]) => `<button type="button" data-${attr}="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('');
  $('bMode').innerHTML = ' ' + seg([['maior', 'Maior (alegre)'], ['menor', 'Menor (triste)']], b.mode, 'm');
  $('bMode').querySelectorAll('button').forEach(x => x.onclick = () => { if (b.mode !== x.dataset.m) { b.mode = x.dataset.m; b.src = 'ready'; b.idx = 0; b.link = null; baseChanged(); } });
  if (b.which === 'mine' && !myProgs.length) b.which = 'ready';
  $('bWhich').innerHTML = seg([['ready', 'Prontas'], ['mine', `As minhas (${myProgs.length})`]], b.which, 'w');
  $('bWhich').querySelectorAll('button').forEach(x => x.onclick = () => { b.which = x.dataset.w; renderBase(); });
  // gêneros que existem neste modo; escolher um filtra a lista e já ajusta o andamento típico
  const sty = PROG_STYLES.filter(([k]) => !k || PROGRESSIONS[b.mode].some(pr => (pr.tags || []).includes(k)));
  if (!sty.some(([k]) => k === b.style)) b.style = '';
  $('bStyles').hidden = b.which === 'mine';
  $('bStyles').innerHTML = '<b>Gênero:</b> ' + seg(sty, b.style, 'sty');
  $('bStyles').querySelectorAll('button').forEach(x => x.onclick = () => { b.style = x.dataset.sty; if (GROOVE_OF[b.style]) { b.groove = GROOVE_OF[b.style]; b.bpm = GROOVES[b.groove].bpm; } baseChanged(); });
  if (b.which === 'mine') {
    $('bList').innerHTML = (myProgs.length ? '' : '<p class="hint">Você ainda não criou nenhuma. Crie na tela Progressões.</p>') + myProgs.map((m, i) => {
      const ch = customChords(b.key, m.mode, m.items, state.sharps);
      return `<button type="button" class="pcard ${b.src === 'mine' && i === b.mine ? 'active' : ''}" data-i="${i}"><b>${esc(m.name)}</b>${b.hide ? '' : `<span>${ch.slice(0, 12).map(c => c.name).join(' – ')}${ch.length > 12 ? ' …' : ''}</span>`}</button>`;
    }).join('');
    $('bList').querySelectorAll('.pcard').forEach(x => x.onclick = () => { b.src = 'mine'; b.mine = +x.dataset.i; b.mode = myProgs[b.mine].mode; b.link = null; baseChanged(); });
  } else {
    $('bList').innerHTML = PROGRESSIONS[b.mode].map((pr, i) => {
      if (b.style && !(pr.tags || []).includes(b.style)) return '';
      const nick = progNick(pr), seq = squeeze(progressionChords(b.key, b.mode, pr, state.sharps).map(c => c.name));
      return `<button type="button" class="pcard ${b.src === 'ready' && i === b.idx ? 'active' : ''}" data-i="${i}"><b>${squeeze(pr.chords.map(c => c[3]))}</b>` +
        `<span>${nick ? `<em>${nick}</em>${b.hide ? '' : ' · '}` : ''}${b.hide ? '' : seq}</span></button>`;
    }).join('');
    $('bList').querySelectorAll('.pcard').forEach(x => x.onclick = () => { b.src = 'ready'; b.idx = +x.dataset.i; b.link = null; baseChanged(); });
  }
  // parou: o desenho fica no acorde em que parou (Agora e Em seguida); trocou de progressão ou tom: volta ao 1º
  const bk = name + '|' + b.key + '|' + b.mode;
  if (b.curKey !== bk || b.cur >= chords.length) { b.cur = 0; b.played = false; }
  b.curKey = bk;
  const chips = chords.map((c, i) => `<div class="bchip${c.inField === false ? ' out' : ''}${(b.playing || b.played) && i === b.cur ? ' on' : ''}">` +
    (b.hide ? '<b>?</b><small>' + (i + 1) + 'º acorde</small>' : `<b>${c.name}</b><small>${c.roman}</small>`) + '</div>').join('');
  $('bPlayer').innerHTML = `<div class="bcols"><div class="bleft"><div class="bnow"><span class="big">${b.hide ? `Em ${keyName} ${b.mode}` : esc(name) + ' em ' + keyName + ' ' + b.mode}</span>` +
    (b.playing ? STOP_BTN.replace('id="pPlay"', 'id="bPlay"') : playBtn('bPlay', 'Tocar')) + '</div>' +
    `<div class="bseq">${chips}</div><div class="bbeats" aria-hidden="true"><i></i><i></i><i></i><i></i></div>` +
    (b.msg ? `<p class="emsg">${b.msg}</p>` : '') +
    (b.playing && b.mudo ? '<p class="hint"><b>Sem som:</b> a sua gravação está tocando; a base anda junto só para mostrar os acordes. Ajuste o <b>Andamento</b> para acompanhar a gravação.</p>' : '') +
    `<p class="hint">${b.playing ? 'Tocando em ciclo, sem parar. Toque em Parar quando quiser.' : 'Toque em Tocar. A base repete a sequência até você parar.'}</p></div>` +
    // desenhos do lado do texto (embaixo dele quando a tela é estreita); o braço fica embaixo, de ponta a ponta
    (b.hide ? '</div>' : '<div class="bvis"><div><small>Agora</small><div id="bNow"></div></div><div class="nx"><small>Em seguida</small><div id="bNext"></div></div></div></div><div class="board-wrap"><div id="bBoard"></div></div>') +
    // como nas outras telas: a parte do braço logo abaixo do braço
    '<div class="roots preg"><b>Tocar tudo em:</b> ' + [['', 'Normal'], ['1', 'Início (1–4)'], ['2', 'Meio (5–8)'], ['3', 'Agudo (9–12)'], ...REG_HIGH]
      .map(([k, l]) => `<button type="button" data-breg="${k}" class="${k === (b.reg || '') ? 'on' : ''}">${l}</button>`).join('') + '</div>';
  $('bPlay').onclick = () => b.playing ? stopBase() : startBase();
  $('bPlayer').querySelectorAll('[data-breg]').forEach(x => x.onclick = () => { b.reg = x.dataset.breg; baseChanged(); });
  paintVis(b.cur);
  $('bOpts').innerHTML =
    `<div class="roots preg"><b>Andamento:</b> ${seg(BPMS.map(([v, l]) => [v, `${l} (${v})`]), b.bpm, 'bpm')}</div>` +
    `<div class="roots preg bstep"><b>Ajuste fino:</b> <button type="button" data-bpmd="-5" aria-label="Mais devagar">−5</button><span><b>${b.bpm}</b> batidas por minuto</span><button type="button" data-bpmd="5" aria-label="Mais rápido">+5</button></div>` +
    `<div class="roots preg"><b>Ritmo:</b> ${seg(GROOVE_ORDER.map(k => [k, GROOVES[k].name]), b.groove, 'gr')}</div>` +
    `<div class="roots preg"><b>Instrumentos:</b> ${[['drums', 'Bateria'], ['bass', 'Baixo'], ['comp', 'Violão']].map(([k, l]) => `<button type="button" data-mx="${k}" class="${b.mix[k] ? 'on' : ''}" aria-pressed="${b.mix[k]}">${l}</button>`).join('')}</div>` +
    `<div class="roots preg"><b>Compassos por acorde:</b> ${seg([[1, '1'], [2, '2']], b.bars, 'bars')}</div>` +
    `<div class="roots preg"><b>Acordes na tela:</b> ${seg([['0', 'Mostrar (assistir)'], ['1', 'Esconder (só ouvir)']], b.hide ? '1' : '0', 'hide')}</div>` +
    '<p class="hint"><b>Esconder</b> tira os nomes dos acordes da tela: bom para treinar o ouvido ou tocar sem olhar. Os pontinhos mostram os 4 tempos do compasso.</p>' +
    `<p class="hint">Andamento é a velocidade, em batidas por minuto. <b>Ritmo</b> é a levada da banda (rock, samba, bossa nova, baião, blues…); ao escolher um ritmo ou um gênero, o andamento típico dele já vem ajustado. Em <b>Instrumentos</b> você desliga a bateria, o baixo ou o violão: desligue o violão para tocar você mesmo por cima.</p>`;
  const bind = (attr, fn) => $('bOpts').querySelectorAll(`[data-${attr}]`).forEach(x => x.onclick = () => { fn(x.dataset[attr]); baseChanged(); });
  bind('bpm', v => { b.bpm = +v; }); bind('bpmd', v => { b.bpm = Math.max(40, Math.min(200, b.bpm + +v)); }); bind('gr', v => { b.groove = v; b.bpm = GROOVES[v].bpm; }); bind('mx', v => { b.mix = { ...b.mix, [v]: !b.mix[v] }; }); bind('bars', v => { b.bars = +v; }); bind('hide', v => { b.hide = v === '1'; });
}


/* ---------- CONTA (login) e MINHAS GRAVAÇÕES (faixas guardadas no servidor do app) ---------- */
const conta = { usuario: null, cadastro: false, login: false, pronto: false, msg: '', err: false, senha: false };
state.rx = { pasta: '', q: '', sel: null, faixas: [], pastas: [], extras: [], carregou: false, carregando: false, msg: '', err: false, edit: false, del: false, speed: 1, loop: true, nova: false, pastaEd: false, pastaDel: false, enviando: '', parar: false, destino: '', destMov: '' };

// progressões: com conta, ficam também no servidor (não somem se o navegador apagar os dados)
let syncTimer = null;
const syncMine = () => {
  if (!conta.usuario) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => api.gravarProgs(myProgs).catch(() => {}), 600);
};
async function puxarProgs() {
  try {
    const { progressoes } = await api.lerProgs(), srv = Array.isArray(progressoes) ? progressoes.filter(validProg) : [];
    const ids = new Set(srv.map(m => m.id)), extra = myProgs.filter(m => !ids.has(m.id)); // as deste aparelho que o servidor não tem
    const juntas = [...srv, ...extra];
    if (progressoes === null || extra.length) await api.gravarProgs(juntas);
    myProgs = juntas; saveMine(true);
    if (state.tab === 'progressoes' && !state.p.ed) renderProgressoes();
  } catch {}
}

async function carregarConta() {
  const e = await api.estado();
  conta.usuario = e.usuario; conta.cadastro = e.cadastro; conta.login = !!e.login; conta.comprime = !!e.comprime; conta.pronto = true;
  $('contaBtn').hidden = !conta.login; // modo simples (sem login): o botão de conta nem aparece
  $('contaBtn').classList.toggle('on', !!conta.usuario);
  $('contaBtn').title = conta.usuario ? `Conta: ${conta.usuario.nome}` : 'Entrar na sua conta';
  if (conta.usuario) { puxarProgs(); puxarMusicas(); }
  state.rx.carregou = false; state.rx.faixas = []; state.rx.sel = null;
  if (state.tab === 'base') renderBase();
}
const campo = (id, rotulo, tipo, auto, extra = '') => `<label>${rotulo}<input id="${id}" type="${tipo}" autocomplete="${auto}" ${extra} required></label>`;
function renderConta() {
  const u = conta.usuario, msg = conta.msg ? `<p class="${conta.err ? 'cerr' : 'cok'}" role="alert">${esc(conta.msg)}</p>` : '';
  let h;
  if (!api.temServidor) h = '<p>A conta funciona quando o aplicativo roda pelo servidor dele, neste computador (<b>npm start</b>).</p>';
  else if (u) h = `<p>Você entrou como <b>${esc(u.nome)}</b> (${esc(u.email)}).</p><p class="hint">Suas gravações e suas progressões ficam guardadas na sua conta.</p>${msg}` +
    (conta.senha ? `<form class="cform" id="cSenha">${campo('cAtual', 'Senha atual', 'password', 'current-password')}${campo('cNova', 'Senha nova (8 ou mais letras ou números)', 'password', 'new-password', 'minlength="8"')}` +
      '<div class="dlg-actions"><button type="submit" class="play">Trocar a senha</button><button type="button" class="link" id="cSenhaNao">Cancelar</button></div></form>'
      : '<div class="dlg-actions"><button type="button" class="play" id="cSair">Sair da conta</button><button type="button" class="link" id="cSenhaSim">Trocar a senha</button></div>');
  else if (conta.cadastro) h = '<p><b>Primeira vez:</b> crie a sua conta. Ela guarda suas gravações e suas progressões.</p>' + msg +
    `<form class="cform" id="cNovo">${campo('cNome', 'Seu nome', 'text', 'name', 'maxlength="80"')}${campo('cEmail', 'E-mail', 'email', 'username')}` +
    `${campo('cPass', 'Senha (8 ou mais letras ou números)', 'password', 'new-password', 'minlength="8"')}${campo('cPass2', 'Repita a senha', 'password', 'new-password', 'minlength="8"')}` +
    '<div class="dlg-actions"><button type="submit" class="play">Criar a conta</button></div></form>';
  else h = msg + `<form class="cform" id="cEntrar">${campo('cEmail', 'E-mail', 'email', 'username')}${campo('cPass', 'Senha', 'password', 'current-password')}` +
    '<div class="dlg-actions"><button type="submit" class="play">Entrar</button></div></form>';
  $('contaBody').innerHTML = h;
  const ir = async (fn, ok) => {
    try { await fn(); conta.msg = ok || ''; conta.err = false; conta.senha = false; await carregarConta(); }
    catch (e) { conta.msg = e.message; conta.err = true; }
    renderConta();
  };
  const val = id => $(id).value;
  if ($('cEntrar')) $('cEntrar').onsubmit = e => { e.preventDefault(); ir(() => api.entrar(val('cEmail'), val('cPass')), 'Pronto, você entrou.'); };
  if ($('cNovo')) $('cNovo').onsubmit = e => {
    e.preventDefault();
    if (val('cPass') !== val('cPass2')) { conta.msg = 'As duas senhas estão diferentes.'; conta.err = true; renderConta(); return; }
    ir(() => api.cadastrar(val('cNome'), val('cEmail'), val('cPass')), 'Conta criada. Você já entrou.');
  };
  if ($('cSair')) $('cSair').onclick = () => ir(() => api.sair(), 'Você saiu da conta.');
  if ($('cSenhaSim')) $('cSenhaSim').onclick = () => { conta.senha = true; conta.msg = ''; renderConta(); };
  if ($('cSenhaNao')) $('cSenhaNao').onclick = () => { conta.senha = false; renderConta(); };
  if ($('cSenha')) $('cSenha').onsubmit = e => { e.preventDefault(); ir(() => api.trocarSenha(val('cAtual'), val('cNova')), 'Senha trocada. Entre de novo com a senha nova.'); };
  const f = $('contaBody').querySelector('input'); if (f) setTimeout(() => f.focus(), 50);
}
const abrirConta = () => { conta.msg = ''; conta.senha = false; renderConta(); const d = $('contaDlg'); d.showModal ? d.showModal() : d.setAttribute('open', ''); };
$('contaBtn').onclick = abrirConta;
$('contaClose').onclick = () => { const d = $('contaDlg'); d.close ? d.close() : d.removeAttribute('open'); };
$('contaDlg').addEventListener('click', e => { if (e.target === $('contaDlg')) $('contaClose').onclick(); });

// Minhas gravações, organizadas em pastas (ex.: "A maior/Blues"), como no pen drive.
// Duas telas: a pasta aberta (com Voltar para a pasta de cima) e a gravação aberta (com Voltar para a pasta dela).
const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|flac|aif|aiff)$/i;
const paiDe = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
const nomeDe = p => p.slice(p.lastIndexOf('/') + 1);
const junta = (...ps) => ps.filter(Boolean).join('/');
const dentro = (f, p) => !p || f.pasta === p || f.pasta.startsWith(p + '/');
const naPasta = (x, p) => x === p || x.startsWith(p + '/');
const nomeLimpo = t => t.replace(/[\\/]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60);
const mostraPasta = p => p ? p.split('/').join(' › ') : 'Início';
const VOLTAR = l => `<button type="button" class="voltar" id="rxVoltar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${esc(l)}</button>`;
async function carregarFaixas() {
  const r = state.rx; r.carregando = true;
  try {
    const d = await api.faixas(); r.faixas = d.faixas; r.pastas = d.pastas; r.carregou = true;
    if (r.sel && !r.faixas.some(f => f.id === r.sel)) r.sel = null;
    r.extras = r.extras.filter(p => !r.pastas.includes(p)); // pasta criada vazia que já recebeu gravação
  }
  catch (e) { r.msg = e.message; r.err = true; if (e.status === 401) await carregarConta(); }
  r.carregando = false;
  if (state.tab === 'base' && state.b.fonte === 'rec') renderRec();
}
const todasPastas = () => { const r = state.rx; return [...new Set([...r.pastas, ...r.extras])].sort((a, b) => a.localeCompare(b, 'pt', { numeric: true, sensitivity: 'base' })); };
const fxInfo = (f, comPasta) => [comPasta && f.pasta && '📁 ' + mostraPasta(f.pasta), f.tom && 'tom ' + f.tom, f.bpm && f.bpm + ' bpm'].filter(Boolean).join(' · ') || 'sem tom e andamento';
// escolher pasta tocando nela (no lugar de digitar o caminho). `fora` = pasta que não pode ser escolhida (ela e as de dentro)
const seletorPastas = (atual, fora) => '<div class="rxpick" role="listbox" aria-label="Escolha a pasta">' +
  ['', ...todasPastas()].filter(p => !(fora && naPasta(p, fora))).map(p => {
    const n = p ? p.split('/').length : 0;
    return `<button type="button" role="option" data-dest="${esc(p)}" style="padding-left:${12 + n * 22}px" class="${p === atual ? 'on' : ''}" aria-selected="${p === atual}">${p ? '📁 ' + esc(nomeDe(p)) : '🏠 Início (fora das pastas)'}</button>`;
  }).join('') + '</div>';
const ligaSeletor = (box, onPick) => box.querySelectorAll('[data-dest]').forEach(b => b.onclick = () => {
  box.querySelectorAll('[data-dest]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
  onPick(b.dataset.dest); // sem redesenhar: o que já foi digitado nos campos continua lá
});
function renderRec() {
  const r = state.rx, a = $('rxAudio');
  queueMicrotask(nowBar);
  const msg = r.msg ? `<p class="${r.err ? 'cerr' : 'cok'}" role="status">${esc(r.msg)}</p>` : '';
  if (!api.temServidor || !conta.usuario) {
    $('rxHead').innerHTML = '<div class="box">' + (!conta.pronto ? '<p>Carregando…</p>' : !api.temServidor
      ? '<p>As gravações ficam guardadas pelo servidor do aplicativo, neste computador. Abra o app pelo atalho <b>Braço e Escalas</b> (ou <b>npm start</b>) para usar.</p>'
      : '<p><b>Minhas gravações:</b> guarde aqui as suas bases (backing tracks) em MP3, M4A ou WAV e toque quando quiser, separadas em pastas.</p><p><button type="button" class="play" id="rxLogin">Entrar na conta</button></p>') + '</div>';
    if ($('rxLogin')) $('rxLogin').onclick = abrirConta;
    $('rxList').innerHTML = ''; $('rxPlayer').hidden = true; return;
  }
  if (!r.carregou && !r.carregando) carregarFaixas();
  if (r.carregou && r.pasta && !todasPastas().includes(r.pasta)) r.pasta = '';
  const f = r.sel ? r.faixas.find(x => x.id === r.sel) : null;
  if (f) return renderFaixaAberta(f, msg);
  $('rxPlayer').hidden = true; // a gravação continua tocando enquanto você anda pelas pastas
  renderPastaAberta(msg);
}
function renderPastaAberta(msg) {
  const r = state.rx, todas = todasPastas();
  const q = fold(r.q), busca = !!q;
  const lista = busca ? r.faixas.filter(f => fold(f.nome + ' ' + f.pasta + ' ' + f.tom).includes(q)) : r.faixas.filter(f => f.pasta === r.pasta);
  const subs = busca ? [] : todas.filter(p => paiDe(p) === r.pasta);
  const quantas = p => r.faixas.filter(f => dentro(f, p)).length;
  const aqui = mostraPasta(r.pasta);
  const voltar = r.pasta && !busca ? VOLTAR('Voltar para ' + (paiDe(r.pasta) ? nomeDe(paiDe(r.pasta)) : 'o Início')) : '';
  const caminho = busca ? '' : '<nav class="rxpath" aria-label="Pasta atual"><span>Você está em:</span> <button type="button" data-ir="" class="' + (r.pasta ? '' : 'on') + '">Início</button>' +
    (r.pasta ? r.pasta.split('/').map((n, i, arr) => ` › <button type="button" data-ir="${esc(arr.slice(0, i + 1).join('/'))}" class="${i === arr.length - 1 ? 'on' : ''}">${esc(n)}</button>`).join('') : '') + '</nav>';
  let painel = '';
  if (r.enviando) painel = `<div class="box"><p><b>${esc(r.enviando)}</b></p><p class="hint">Arquivos WAV são diminuídos ao guardar; cada um leva alguns segundos.</p><div class="dlg-actions"><button type="button" class="link danger" id="rxStop">Parar de acrescentar</button></div></div>`;
  else if (r.nova) painel = `<div class="box"><p><b>Nova pasta</b> dentro de <b>📁 ${esc(aqui)}</b></p><div class="rxform"><label>Nome da pasta<input id="rxNovaN" maxlength="60" placeholder="Ex.: Blues ou Djavan"></label></div>` +
    '<div class="dlg-actions"><button type="button" class="play" id="rxNovaOk">Criar</button><button type="button" class="link" id="rxNovaNo">Cancelar</button></div></div>';
  else if (r.pastaEd) painel = `<div class="box"><p><b>Mudar a pasta ${esc(nomeDe(r.pasta))}</b></p><div class="rxform"><label>Nome<input id="rxPN" maxlength="60" value="${esc(nomeDe(r.pasta))}"></label></div>` +
    `<p><b>Fica dentro de:</b> toque na pasta</p>${seletorPastas(paiDe(r.pasta), r.pasta)}` +
    '<div class="dlg-actions"><button type="button" class="play" id="rxPOk">Guardar</button><button type="button" class="link" id="rxPNo">Cancelar</button></div></div>';
  const delP = r.pastaDel; r.pastaDel = false;
  const acoesPasta = r.pasta && !busca && !painel ? `<p class="rxacts"><button type="button" class="link" id="rxPEd">Mudar o nome ou o lugar desta pasta</button> <button type="button" class="link danger" id="rxPDel">${delP ? `Toque de novo para apagar a pasta e as ${quantas(r.pasta)} gravação(ões) dela` : 'Apagar esta pasta'}</button></p>` : '';
  const vazio = r.carregou && !r.faixas.length && !r.extras.length ? '<p class="hint">Você ainda não guardou nenhuma gravação. Toque em <b>+ Adicionar backing tracks</b> para trazer do pen drive ou do computador.</p>'
    : r.carregou && !busca && !subs.length && !lista.length ? '<p class="hint">Esta pasta está vazia. Toque em <b>+ Adicionar backing tracks</b> para pôr gravações nela.</p>'
    : busca && !lista.length ? '<p class="hint">Nenhuma gravação com essa busca.</p>' : '';
  const dica = busca || r.enviando ? '' : `<p class="hint">Toque em <b>+ Adicionar backing tracks</b>, abra a pasta do pen drive ou do computador e escolha as músicas (pode marcar várias). Elas entram em <b>📁 ${esc(aqui)}</b>. ` +
    '<button type="button" class="link" id="rxPick">Trazer uma pasta inteira, com as pastas de dentro</button></p>' +
    (!conta.comprime ? '<p class="hint">Aviso: falta o programa que diminui os WAV (ffmpeg); eles serão guardados do tamanho original.</p>' : '');
  $('rxHead').innerHTML = voltar + caminho +
    `<div class="rxbar"><input id="rxQ" type="search" placeholder="Buscar em todas as pastas: nome, pasta ou tom" value="${esc(r.q)}" autocomplete="off">` +
    `<button type="button" class="play" id="rxAdd" ${r.enviando ? 'disabled' : ''}>+ Adicionar backing tracks</button><button type="button" class="play" id="rxNova" ${r.enviando ? 'disabled' : ''}>+ Nova pasta</button></div>` +
    dica + painel + msg + acoesPasta + vazio;
  const fecha = () => { r.nova = r.pastaEd = false; };
  const ir = p => { r.pasta = p; fecha(); r.msg = ''; renderRec(); tabJump = true; $('tab-base').scrollIntoView({ block: 'start' }); };
  if ($('rxVoltar')) $('rxVoltar').onclick = () => ir(paiDe(r.pasta));
  $('rxHead').querySelectorAll('[data-ir]').forEach(x => x.onclick = () => ir(x.dataset.ir));
  $('rxQ').oninput = e => { r.q = e.target.value; const pos = e.target.selectionStart; renderRec(); $('rxQ').focus(); $('rxQ').setSelectionRange(pos, pos); };
  $('rxAdd').onclick = () => { fecha(); r.msg = ''; r.destino = r.pasta; $('rxFile').value = ''; $('rxFile').click(); };
  $('rxNova').onclick = () => { const v = !r.nova; fecha(); r.nova = v; r.msg = ''; renderRec(); if (v) $('rxNovaN').focus(); };
  if ($('rxStop')) $('rxStop').onclick = () => { r.parar = true; };
  if ($('rxPick')) $('rxPick').onclick = () => { fecha(); r.msg = ''; r.destino = r.pasta; $('rxDir').value = ''; $('rxDir').click(); };
  if ($('rxNovaNo')) $('rxNovaNo').onclick = () => { r.nova = false; renderRec(); };
  if ($('rxNovaOk')) {
    const criar = () => {
      const n = nomeLimpo($('rxNovaN').value); if (!n) { $('rxNovaN').focus(); return; }
      const p = junta(r.pasta, n);
      if (p.split('/').length > 6) { r.msg = 'Pastas demais, uma dentro da outra (no máximo 6).'; r.err = true; r.nova = false; renderRec(); return; }
      if (!todasPastas().includes(p)) r.extras.push(p);
      r.pasta = p; r.nova = false; r.msg = 'Pasta criada. Agora toque em + Adicionar backing tracks para pôr gravações nela.'; r.err = false; renderRec();
    };
    $('rxNovaOk').onclick = criar; $('rxNovaN').onkeydown = e => { if (e.key === 'Enter') criar(); };
  }
  if ($('rxPEd')) $('rxPEd').onclick = () => { fecha(); r.pastaEd = true; r.destMov = paiDe(r.pasta); r.msg = ''; renderRec(); $('rxPN').focus(); };
  if ($('rxPNo')) $('rxPNo').onclick = () => { r.pastaEd = false; renderRec(); };
  if (r.pastaEd) ligaSeletor($('rxHead'), p => { r.destMov = p; });
  if ($('rxPOk')) $('rxPOk').onclick = async () => {
    const n = nomeLimpo($('rxPN').value); if (!n) { $('rxPN').focus(); return; }
    const de = r.pasta, para = junta(r.destMov, n);
    if (para === de) { r.pastaEd = false; renderRec(); return; }
    if (todasPastas().some(p => p !== de && p.toLowerCase() === para.toLowerCase())) { r.msg = 'Já existe uma pasta com esse nome aí. Escolha outro nome.'; r.err = true; renderRec(); return; }
    try {
      if (r.pastas.some(p => naPasta(p, de))) await api.moverPasta(de, para);
      r.extras = r.extras.map(p => naPasta(p, de) ? para + p.slice(de.length) : p);
      r.pasta = para; r.pastaEd = false; r.msg = 'Pasta guardada.'; r.err = false; await carregarFaixas();
    } catch (e) { r.msg = e.message; r.err = true; renderRec(); }
  };
  if ($('rxPDel')) $('rxPDel').onclick = async () => {
    if (!delP) { r.pastaDel = true; renderRec(); return; }
    const p = r.pasta;
    try {
      if (r.faixas.some(f => dentro(f, p))) await api.apagarPasta(p);
      r.extras = r.extras.filter(x => !naPasta(x, p));
      r.pasta = paiDe(p); r.msg = 'Pasta apagada.'; r.err = false; await carregarFaixas();
    } catch (e) { r.msg = e.message; r.err = true; renderRec(); }
  };
  $('rxList').innerHTML = subs.map(p => `<button type="button" class="pcard rxfolder" data-p="${esc(p)}"><b>📁 ${esc(nomeDe(p))}</b><span>${quantas(p)} gravação(ões)</span></button>`).join('') +
    lista.map(f => `<button type="button" class="pcard" data-id="${f.id}"><b>🎵 ${esc(f.nome)}</b><span>${esc(fxInfo(f, busca))}</span></button>`).join('');
  $('rxList').querySelectorAll('[data-p]').forEach(x => x.onclick = () => ir(x.dataset.p));
  $('rxList').querySelectorAll('[data-id]').forEach(x => x.onclick = () => {
    r.sel = +x.dataset.id; r.edit = r.del = false; r.msg = '';
    const a = $('rxAudio'); a.src = api.audioUrl(r.sel); r.tocando = r.sel; a.play().catch(() => {});
    renderRec(); tabJump = true; $('tab-base').scrollIntoView({ block: 'start' });
  });
}
function renderFaixaAberta(f, msg) {
  const r = state.rx, a = $('rxAudio');
  $('rxHead').innerHTML = VOLTAR('Voltar para ' + (f.pasta ? nomeDe(f.pasta) : 'o Início')) + msg;
  $('rxList').innerHTML = '';
  $('rxVoltar').onclick = () => { r.sel = null; r.edit = r.del = false; r.msg = ''; if (r.q && !fold(f.nome + ' ' + f.pasta + ' ' + f.tom).includes(fold(r.q))) r.q = ''; if (!r.q) r.pasta = f.pasta; renderRec(); tabJump = true; $('tab-base').scrollIntoView({ block: 'start' }); };
  $('rxPlayer').hidden = false;
  if (r.tocando !== f.id) { a.src = api.audioUrl(f.id); r.tocando = f.id; }
  a.loop = r.loop; a.playbackRate = r.speed; a.preservesPitch = a.webkitPreservesPitch = true; // mais lento sem mudar o tom
  $('rxInfo').innerHTML = `<p><b class="big">🎵 ${esc(f.nome)}</b></p><p>${esc(fxInfo(f, true))}</p>`;
  const delArm = r.del; r.del = false;
  $('rxCtl').innerHTML = `<div class="roots preg"><b>Velocidade:</b> ${[[0.5, 'Bem lenta'], [0.75, 'Lenta'], [1, 'Normal'], [1.25, 'Rápida']].map(([v, l]) => `<button type="button" data-sp="${v}" class="${r.speed === v ? 'on' : ''}">${l}</button>`).join('')}</div>` +
    `<div class="roots preg"><b>Repetir:</b> <button type="button" data-lp="1" class="${r.loop ? 'on' : ''}">Sem parar</button><button type="button" data-lp="0" class="${r.loop ? '' : 'on'}">Uma vez</button></div>` +
    '<p class="hint">Mais lenta não muda o tom: bom para estudar um trecho difícil.</p>' +
    (r.edit ? `<div class="rxform"><label>Nome<input id="rxN" maxlength="120" value="${esc(f.nome)}"></label>` +
      `<label>Tom (ex.: A, F#, Em)<input id="rxT" maxlength="4" value="${esc(f.tom)}"></label><label>Andamento (bpm)<input id="rxB" type="number" min="30" max="300" inputmode="numeric" value="${f.bpm || ''}"></label></div>` +
      `<p><b>Pasta:</b> toque na pasta onde ela vai ficar</p>${seletorPastas(f.pasta)}` +
      '<div class="dlg-actions"><button type="button" class="play" id="rxSave">Guardar</button><button type="button" class="link" id="rxEditNo">Cancelar</button></div>'
      : `<p><button type="button" class="link" id="rxEdit">Mudar nome, pasta, tom ou andamento</button> <button type="button" class="link danger" id="rxDel">${delArm ? 'Toque de novo para apagar de vez' : 'Apagar esta gravação'}</button></p>`);
  $('rxCtl').querySelectorAll('[data-sp]').forEach(x => x.onclick = () => { r.speed = +x.dataset.sp; renderRec(); });
  $('rxCtl').querySelectorAll('[data-lp]').forEach(x => x.onclick = () => { r.loop = x.dataset.lp === '1'; renderRec(); });
  if ($('rxEdit')) $('rxEdit').onclick = () => { r.edit = true; r.destMov = f.pasta; renderRec(); };
  if ($('rxEditNo')) $('rxEditNo').onclick = () => { r.edit = false; renderRec(); };
  if (r.edit) ligaSeletor($('rxCtl'), p => { r.destMov = p; });
  if ($('rxSave')) $('rxSave').onclick = async () => {
    try {
      await api.mudarFaixa(f.id, { nome: $('rxN').value, pasta: r.destMov, tom: $('rxT').value.trim(), bpm: $('rxB').value });
      r.edit = false; r.msg = r.destMov !== f.pasta ? `Guardado. Agora ela está em 📁 ${mostraPasta(r.destMov)}.` : 'Guardado.'; r.err = false; await carregarFaixas();
    } catch (e) { r.msg = e.message; r.err = true; renderRec(); }
  };
  if ($('rxDel')) $('rxDel').onclick = async () => {
    if (!delArm) { r.del = true; renderRec(); return; }
    try { await api.apagarFaixa(f.id); if (r.tocando === f.id) { a.pause(); a.removeAttribute('src'); a.load(); r.tocando = null; } r.sel = null; r.pasta = f.pasta; r.msg = 'Gravação apagada.'; r.err = false; await carregarFaixas(); }
    catch (e) { r.msg = e.message; r.err = true; renderRec(); }
  };
}
// arquivos soltos (rxFile) ou uma pasta inteira com as de dentro (rxDir: cada arquivo traz o caminho relativo;
// o servidor arruma o nome dessas pastas: '06 - B. T. EM - E MENOR' vira 'E menor')
async function acrescentar(lista) {
  const r = state.rx;
  const arqs = [...lista].filter(f => AUDIO_EXT.test(f.name) && !f.name.startsWith('.'));
  if (!arqs.length) { r.msg = 'Não achei nenhum arquivo de áudio (MP3, M4A, WAV…) no que você escolheu.'; r.err = true; renderRec(); return; }
  let ok = 0, rep = 0; const erros = []; r.parar = false;
  for (let i = 0; i < arqs.length && !r.parar; i++) {
    const f = arqs[i], rel = f.webkitRelativePath || '', sub = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
    // já guardado (mesmo arquivo, mesmo tamanho) nesta pasta ou nas de dentro: nem envia
    if (r.faixas.some(x => x.origem === f.name && x.original === f.size && dentro(x, r.destino) && (sub || x.pasta === r.destino))) { rep++; continue; }
    r.enviando = `Guardando ${i + 1} de ${arqs.length}: ${f.name}`; r.msg = ''; renderRec();
    try { const x = await api.enviarFaixa(f, r.destino, sub); if (x.repetida) rep++; else { ok++; r.faixas.push(x); } }
    catch (err) { erros.push(`${f.name}: ${err.message}`); if (err.status === 0) break; }
  }
  r.enviando = '';
  r.msg = (r.parar ? 'Parado. ' : '') + `${ok} gravação(ões) guardada(s).` + (rep ? ` ${rep} já estava(m) guardada(s).` : '') + (erros.length ? ' Não deu certo: ' + erros.join(' · ') : '');
  r.err = !!erros.length; r.parar = false;
  await carregarFaixas();
}
$('rxFile').onchange = e => acrescentar(e.target.files);
$('rxDir').onchange = e => acrescentar(e.target.files);
// gravação começou: a base do app, se estiver tocando, continua andando, mas sem som; parou a gravação, para a base sem som
$('rxAudio').addEventListener('play', () => { state.nb = 'rec'; state.recOpen = true; if (state.b.playing && !state.b.mudo) startBase(); nowBar(); });
['pause', 'ended'].forEach(ev => $('rxAudio').addEventListener(ev, () => { if (state.b.mudo) stopBase(); nowBar(); }));
['pause', 'ended'].forEach(ev => $('rxAudio').addEventListener(ev, () => nowBar()));
const NB_ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="2.6" height="14" rx="1"/><path d="M19 5v14L8.5 12z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
};
// barra embaixo com o que toca fora da tela dele (outra aba ou outra pasta), tocando ou pausado:
// o nome (toque para abrir), voltar ao começo, iniciar, pausar e fechar. `state.nb` = o que está na barra ('rec' ou 'base'); fechar zera.
function nowBar() {
  const bar = $('nowBar'), a = $('rxAudio'), r = state.rx, b = state.b;
  // gravação aberta fica na barra (mesmo pausada ou com a base do app tocando) até fechar no X
  const item = (state.nb === 'rec' || state.recOpen) && a.src && r.tocando != null ? 'rec' : state.nb === 'base' && (b.playing || b.pausada) ? 'base' : null;
  const rec = item === 'rec', tocando = rec ? !a.paused : b.playing;
  const naTela = state.tab === 'base' && (rec ? b.fonte === 'rec' && r.sel === r.tocando : b.fonte !== 'rec');
  bar.hidden = !item || naTela;
  document.body.classList.toggle('nb-on', !bar.hidden);
  if (bar.hidden) return;
  const f = rec && r.faixas.find(x => x.id === r.tocando);
  const nome = rec ? (f ? f.nome : 'Gravação') : 'Base: ' + (b.nome || '');
  bar.classList.toggle('pausado', !tocando);
  const btn = (id, cls, label, icon, off) => `<button type="button" class="nbbtn ${cls}" id="${id}" aria-label="${label}" title="${label}"${off ? ' disabled' : ''}>${icon}</button>`;
  bar.innerHTML = `<button type="button" class="nbgo" id="nbGo" title="Abrir">🎵 ${esc(nome)}</button>` +
    btn('nbBack', 'sec', 'Voltar ao começo', NB_ICON.back, !rec && !tocando) + // base pausada já recomeça do começo
    btn('nbPP', 'pp', tocando ? 'Pausar' : 'Iniciar', tocando ? NB_ICON.pause : NB_ICON.play) + // um botão só: troca entre iniciar e pausar
    btn('nbX', 'sec', 'Fechar', NB_ICON.x);
  $('nbBack').onclick = () => {
    if (rec) { try { a.currentTime = 0; } catch {} } else startBase(); // a base recomeça a sequência
    nowBar();
  };
  $('nbPP').onclick = () => {
    if (tocando) { if (rec) a.pause(); else { stopBase(); b.pausada = true; } } // a base não tem "meio": iniciar recomeça a sequência
    else if (rec) a.play().catch(() => {}); else startBase();
    nowBar();
  };
  $('nbX').onclick = () => {
    state.nb = null; if (rec) state.recOpen = false;
    if (rec) { a.pause(); try { a.currentTime = 0; } catch {} } else stopBase();
    nowBar();
  };
  $('nbGo').onclick = () => {
    if (rec) { b.fonte = 'rec'; r.sel = r.tocando; r.edit = r.del = false; } else b.fonte = 'app';
    setTab('base');
  };
}

/* ---------- ABA ESCALAS ---------- */
const formulaText = name => SCALES[name].map(i => STEP_NAME[i]).join(' · ');

function renderScaleChords(hf, sp) {
  const box = $('scaleChords');
  if (!hf.length) { box.innerHTML = ''; return; } // escala sem acordes próprios (cromática, diminuta, tom inteiro…)
  const campo = !!harmonicField(state.root, state.scale, state.sharps), proprio = !campo && !scaleParent(state.scale) && state.scale !== 'Blues';
  const chords = hf.map(c => {
    const t = CHORD_TYPES[c.type], rn = c.rn || c.chord.replace(/[m°+]$/, '');
    return { name: c.chord, roman: c.roman, rootPc: c.notes[0], pcs: c.notes, names: spellChordFromRoot(rn, t.iv, t.letters), v: scaleVoicing(c.notes[0], c.type, c.bass) };
  });
  const er = state.escreg || '';
  box.innerHTML = seqCards(chords, state.schord) +
    '<div class="roots preg"><b>Tocar tudo em:</b> ' + [['', 'Normal'], ['1', 'Início (1–4)'], ['2', 'Meio (5–8)'], ['3', 'Agudo (9–12)'], ...REG_HIGH]
      .map(([k, l]) => `<button type="button" data-er="${k}" class="${k === er ? 'on' : ''}">${l}</button>`).join('') +
    '</div><p class="hint">Muda a forma de todos os acordes de uma vez para aquela parte do braço. Normal: segue a <b>Parte do braço</b> escolhida acima.</p>' +
    (campo ? `<h3>Acordes desta escala (campo harmônico)</h3><p class="hint">São os 7 acordes que combinam com a escala ${esc(sp[0] + ' ' + state.scale)}. `
    : state.scale === 'Blues' ? `<h3>Acordes do blues</h3><p class="hint">No blues em ${esc(sp[0])} todo acorde leva sétima. Os principais são o <b>I7, IV7 e V7</b>, os do blues de 12 compassos; o <b>bIII7, bV7 e bVII7</b> são acordes de passagem, que dão o tempero do blues. A escala Blues serve para solar em cima de todos eles. `
    : proprio ? `<h3>Acordes desta escala</h3><p class="hint">Para cada nota da ${esc(sp[0] + ' ' + state.scale)}, o acorde que usa só notas dela (maior, menor, diminuto, aumentado ou suspenso). Nota sem acorde assim fica de fora. `
    : `<h3>Acordes desta escala</h3><p class="hint">A ${esc(sp[0] + ' ' + state.scale)} tem ${sp.length} notas; ${sp.length > 7 ? 'estes são os acordes que combinam com ela' : 'cada uma tem o seu acorde'}. Eles vêm da escala ${scaleParent(state.scale)} de ${esc(sp[0])}, que tem quase as mesmas notas. `) + `Toque num acorde para ouvir e ver no braço a mesma forma do desenho; toque de novo para voltar à escala.</p>`;
  box.querySelectorAll('[data-er]').forEach(b => b.onclick = () => { state.escreg = b.dataset.er; keepScroll(renderEscalas); });
  box.querySelectorAll('.pc').forEach(b => b.onclick = () => {
    const i = +b.dataset.i, same = state.schord === i;
    state.schord = same ? null : i; state.sel = null;
    if (!same) strumV(chords[i].v);
    keepScroll(renderEscalas);
  });
}
function renderEscalas() {
  $('scale').value = state.scale;
  const notes = scaleNotes(state.root, state.scale);
  const sp = spelledScale(state.root, state.scale, state.sharps), names = nameMap(notes, sp);
  $('title').textContent = `${sp[0]} ${state.scale}  (${ptOf(sp[0])})`;
  $('scaleInfo').innerHTML =
    `<p>Notas: <b>${sp.join(' - ')}</b></p>` +
    `<p>${SCALE_INFO[state.scale]}</p>` +
    `<p>Receita (de uma nota para a próxima): ${formulaText(state.scale)}. Um tom são 2 casas, um semitom é 1 casa.</p>` +
    `<p>${playBtn('playScale', 'Ouvir a escala')}</p>`;
  $('playScale').onclick = () => { let m = 48 + state.root; sequence([m, ...SCALES[state.scale].map(i => (m += i))]); };
  const rk = [state.root, state.scale, state.frets, state.all, state.sharps].join('|');
  if (rk !== state.revealKey) { state.revealKey = rk; state.revealed.clear(); }
  // acordes da escala (campo harmônico): tocar num deixa as notas dele em verde no braço
  const hf = scaleChords(state.root, state.scale, state.sharps);
  if (state.schordKey !== state.root + '|' + state.scale + '|' + state.sharps) { state.schordKey = state.root + '|' + state.scale + '|' + state.sharps; state.schord = null; }
  const sch = hf && state.schord != null ? hf[state.schord] : null;
  // acorde escolhido: o braço mostra a mesma forma do desenho (não as notas dele espalhadas pelo braço todo)
  const schV = sch && scaleVoicing(sch.notes[0], sch.type, sch.bass);
  const schNames = sch && nameMap(sch.notes, spellChordFromRoot(sch.rn || sch.chord.replace(/[m°+]$/, '').replace(/7$/, ''), CHORD_TYPES[sch.type].iv, CHORD_TYPES[sch.type].letters));
  drawBoard($('board'), state.frets, {
    inScale: new Set(notes), names: schNames || names, exact: schV ? schV.frets : null, hl: state.sel ? state.sel.notes : null, range: state.ereg && state.ereg !== 'all' ? state.ereg.split('-').map(Number) : null,
    only: state.eonce === '1' ? oneOctave(state.root, notes, ...(state.ereg && state.ereg !== 'all' ? state.ereg.split('-').map(Number) : [0, 24])) : null, rootPc: sch ? sch.notes[0] : state.root, all: state.all,
    hide: state.hide, revealed: state.revealed,
    onReveal: state.hide ? k => { if (!state.revealed.has(k)) { state.revealed.add(k); keepScroll(renderEscalas); } } : null });
  $('trainBar').hidden = !state.hide;
  if (state.hide) {
    const total = $('board').querySelectorAll('circle.nt').length, seen = state.revealed.size;
    $('trainBar').innerHTML = `<p><b>Modo treino ligado.</b> Os nomes das notas estão escondidos.</p>` +
      `<ol class="steps-train"><li>Olhe uma bolinha e diga qual nota você acha que é.</li><li>Toque nela: o nome aparece e a nota toca.</li><li>Confira se acertou e passe para a próxima.</li></ol>` +
      `<p><b>${seen ? `Você já revelou ${seen} de ${total} notas.` : `São ${total} notas para descobrir.`}</b> ` +
      `${state.all ? '' : 'Para treinar o braço inteiro, marque "Mostrar todas as notas". '}Para sair, toque em "Mostrar" em Nomes das notas.</p>` +
      (seen ? '<p><button type="button" class="link" id="hideAgain">Esconder de novo (recomeçar)</button></p>' : '');
    if (seen) $('hideAgain').onclick = () => { state.revealed.clear(); keepScroll(renderEscalas); };
  }

  const labels = scaleDegreeLabels(state.root, state.scale, state.sharps);
  if (state.sel && state.sel.scale === state.scale) {
    const i = state.sel.idx;
    $('selInfo').hidden = false;
    $('selInfo').innerHTML = `<p><b>${sp[i]}</b> (${ptOf(sp[i])}) é a ${ORD[i]} nota da escala, o grau ${labels[i]}. ` +
      (i === 0 ? 'É a tônica, a "nota de casa" onde a escala começa e termina.' : 'Aparece em verde no braço, em todas as posições onde ela existe.') + '</p>';
  } else $('selInfo').hidden = true;
  renderScaleChords(hf, sp);
  // tablatura e partitura da escala: uma oitava subindo e descendo, na parte do braço escolhida
  {
    const rg = state.ereg && state.ereg !== 'all' ? state.ereg.split('-').map(Number) : [0, 24];
    const pos = [...oneOctave(state.root, notes, rg[0], rg[1], 2)].map(k => k.split(',').map(Number));
    const lo = Math.min(...pos.map(midiOf)), one = pos.filter(p => midiOf(p) <= lo + 12);
    $('eScoreBox').hidden = !one.length;
    if (one.length) scoreBox($('eScore'), upDown(one), { bpm: 80, spell: pc => names.get(pc) });
  }

  $('scaleCards').innerHTML = Object.keys(SCALES).map(name => {
    const ns = spelledScale(state.root, name, state.sharps), lb = scaleDegreeLabels(state.root, name, state.sharps);
    const cells = ns.map((n, i) => {
      const on = state.sel && state.sel.scale === name && state.sel.idx === i;
      return `<button type="button" class="cell ${on ? 'on' : ''} ${i === 0 ? 'root' : ''}" data-s="${name}" data-i="${i}"><b>${n}</b><small>${lb[i]}</small></button>`;
    }).join('');
    return `<div class="scard ${name === state.scale ? 'active' : ''}"><div class="name">${name}</div><div class="row${ns.length > 8 ? ' wide' : ''}">${cells}</div></div>`;
  }).join('');
  document.querySelectorAll('#scaleCards .cell').forEach(c => c.onclick = () => {
    const name = c.dataset.s, i = +c.dataset.i;
    const same = state.sel && state.sel.scale === name && state.sel.idx === i;
    state.scale = name;
    state.sel = same ? null : { scale: name, idx: i, notes: [scaleNotes(state.root, name)[i]] }; state.schord = null;
    if (!same) playNote(48 + state.root + ((state.sel.notes[0] - state.root + 12) % 12));
    render();
  });
}

/* ---------- TABLATURA E PARTITURA (Escalas, Arpejo, Progressões e Músicas) ---------- */
state.sv = 'both'; state.sspeed = 1; state.sloop = false;
// opções do desenho, lembradas neste aparelho: nomes das notas, contagem, número das cordas, tamanho, metrônomo, contar antes
const SOPT_KEY = 'braco-score';
state.so = (() => { const d = { names: '', count: false, strings: false, size: 'n', met: false, cin: false, open: false };
  try { return { ...d, ...JSON.parse(localStorage.getItem(SOPT_KEY) || '{}') }; } catch { return d; } })();
const saveSo = () => { try { localStorage.setItem(SOPT_KEY, JSON.stringify(state.so)); } catch {} };
const SIZE_W = { p: 1250, n: 1000, g: 760 };
let scorePlay = null; // o que está tocando: { host, stop }
function stopScore() { if (scorePlay) scorePlay.stop(); }
function playScore(host, ev, bpm, onStep, from = 0, first = true) {
  stopScore(); stopProg(); if (state.b.playing && !state.b.mudo) stopBase();
  const spb = 60 / (bpm * state.sspeed), timers = [], o = host._score || {}, beats = o.beats || 4;
  const mark = i => {
    host.querySelectorAll('.tabsvg g.on').forEach(g => g.classList.remove('on'));
    const g = host.querySelector(`.tabsvg g[data-i="${i}"]`);
    if (g) { g.classList.add('on'); if (i % 8 === 0) g.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
    if (onStep) onStep(i);
  };
  let t = 0.08;
  if (!(from < ev.length)) from = 0;
  // contar antes: um compasso de batidas (só na 1ª volta)
  if (state.so.cin && first) { for (let k = 0; k < beats; k++) { drum(k ? 'hat' : 'rim', t, k ? 1.4 : 1); t += spb; } }
  const t0 = t;
  let b0 = o.pickup > 0 && o.pickup < beats ? beats - o.pickup : 0; // tempo (contado desde o 1º compasso) onde a nota "from" cai
  for (let i = 0; i < from; i++) b0 += ev[i].d;
  for (let i = from; i < ev.length; i++) {
    const e = ev[i];
    if (e.n.length === 1) playNote(midiOf(e.n[0]), t); else if (e.n.length) strum(eventFrets(e), t);
    timers.push(setTimeout(() => mark(i), t * 1000));
    t += e.d * spb;
  }
  // metrônomo: uma batida por tempo, mais forte no 1º do compasso
  if (state.so.met) {
    const b1 = b0 + (t - t0) / spb;
    for (let k = Math.ceil(b0 - 1e-6); k < b1 - 1e-6; k++) drum(k % beats ? 'hat' : 'rim', t0 + (k - b0) * spb, k % beats ? 1.4 : 1);
  }
  const end = () => {
    timers.forEach(clearTimeout); scorePlay = null;
    host.querySelectorAll('.tabsvg g.on').forEach(g => g.classList.remove('on'));
    const b = host.querySelector('.scPlay'); if (b) b.outerHTML = playBtnHtml(false);
    bindScorePlay(host);
    if (onStep) onStep(-1);
  };
  // no fim: com Repetir ligado, volta ao começo (ou à nota marcada) depois de um tempo
  timers.push(setTimeout(() => {
    end();
    const o = host._score;
    if (state.sloop && o && o.ev.length && host.isConnected) playScore(host, o.ev, o.bpm, o.onStep, o.from || 0, false);
  }, t * 1000 + (state.sloop ? spb * 1000 : 200)));
  scorePlay = { host, stop: () => { end(); stopAll(); } };
  const b = host.querySelector('.scPlay'); if (b) b.outerHTML = playBtnHtml(true);
  bindScorePlay(host);
}
const playBtnHtml = on => `<button type="button" class="play scPlay${on ? ' stop' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${on ? '<rect x="6" y="6" width="12" height="12" rx="1.5"/>' : '<path d="M7 4.5v15l12-7.5z"/>'}</svg><span>${on ? 'Parar' : 'Tocar'}</span></button>`;
function bindScorePlay(host) {
  const b = host.querySelector('.scPlay'), o = host._score;
  if (b && o) b.onclick = () => (scorePlay && scorePlay.host === host ? stopScore() : playScore(host, o.ev, o.bpm, o.onStep, o.from || 0));
}
// caixa com Tocar, velocidade, repetir, o jeito de ver e "Mais opções" (nomes, contagem, cordas, tamanho, metrônomo)
function scoreBox(host, ev, o = {}) {
  host._score = { ev, bpm: o.bpm || 90, onStep: o.onStep, from: o.from || 0, beats: o.beats || 4, pickup: o.pickup || 0 };
  const playing = scorePlay && scorePlay.host === host, so = state.so;
  const seg = (arr, cur, attr) => arr.map(([v, l]) => `<button type="button" data-${attr}="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('');
  const yn = (k, a, b = 'Sim') => seg([['0', 'Não'], ['1', b]], so[k] ? '1' : '0', 'so-' + k);
  host.innerHTML = `<div class="sctools">${playBtnHtml(playing)}` +
    `<div class="roots preg"><b>Velocidade:</b> ${seg([[0.5, 'Bem devagar'], [0.75, 'Devagar'], [1, 'Normal'], [1.25, 'Rápido']], state.sspeed, 'ssp')}</div>` +
    `<div class="roots preg"><b>Repetir:</b> ${seg([['0', 'Não'], ['1', 'Sem parar']], state.sloop ? '1' : '0', 'slp')}</div></div>` +
    `<div class="roots preg"><b>Ver:</b> ${seg([['both', 'Partitura e tablatura'], ['tab', 'Só tablatura'], ['staff', 'Só partitura']], state.sv, 'sv')}</div>` +
    `<details class="scopts"${so.open ? ' open' : ''}><summary>Mais opções</summary>` +
    `<div class="roots preg"><b>Nome das notas embaixo:</b> ${seg([['', 'Não'], ['abc', 'C D E'], ['doremi', 'Dó Ré Mi']], so.names, 'so-names')}</div>` +
    `<div class="roots preg"><b>Contagem dos tempos (1 e 2 e):</b> ${yn('count')}</div>` +
    `<div class="roots preg"><b>Número das cordas na tablatura:</b> ${yn('strings')}</div>` +
    `<div class="roots preg"><b>Tamanho:</b> ${seg([['p', 'Pequeno'], ['n', 'Normal'], ['g', 'Grande']], so.size, 'so-size')}</div>` +
    `<div class="roots preg"><b>Metrônomo (bate o tempo):</b> ${yn('met', 0, 'Ligado')}</div>` +
    `<div class="roots preg"><b>Contar antes de começar:</b> ${yn('cin', 0, '1 compasso')}</div></details>` +
    (ev.length ? `<div class="scorewrap">${scoreSvg(ev, { staff: state.sv !== 'tab', tab: state.sv !== 'staff', beats: o.beats || 4, pickup: o.pickup || 0,
      width: SIZE_W[so.size] || 1000, names: so.names || null, count: so.count, strings: so.strings,
      spell: o.spell && (pc => o.spell(pc) || (state.sharps ? SHARP : FLAT)[pc]), sharps: state.sharps })}</div>`
      : '<p class="hint">Ainda não há notas.</p>') +
    (state.sv !== 'staff' ? '<p class="hint">Tablatura: cada linha é uma corda (a de cima é a 1ª, a mais fina) e o número é a casa; 0 = corda solta.</p>' : '');
  bindScorePlay(host);
  host.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { state.sv = b.dataset.sv; keepScroll(render); });
  host.querySelectorAll('[data-ssp]').forEach(b => b.onclick = () => { state.sspeed = +b.dataset.ssp; stopScore(); keepScroll(render); });
  host.querySelectorAll('[data-slp]').forEach(b => b.onclick = () => { state.sloop = b.dataset.slp === '1'; keepScroll(render); });
  for (const k of ['names', 'count', 'strings', 'size', 'met', 'cin'])
    host.querySelectorAll(`[data-so-${k}]`).forEach(b => b.onclick = () => {
      const v = b.getAttribute('data-so-' + k);
      so[k] = k === 'names' || k === 'size' ? v : v === '1';
      saveSo(); if (k === 'met' || k === 'cin') stopScore(); keepScroll(render);
    });
  host.querySelector('.scopts').ontoggle = e => { so.open = e.target.open; saveSo(); };
  // tocar numa nota do desenho (aba Músicas): ouvir, marcar, editar
  const svg = host.querySelector('.tabsvg');
  if (svg && o.onPick) {
    svg.classList.add('pick');
    if (o.sel >= 0) svg.querySelector(`g[data-i="${o.sel}"]`)?.classList.add('sel');
    svg.onclick = e => { const g = e.target.closest && e.target.closest('g[data-i]'); if (g) o.onPick(+g.dataset.i); };
  }
}

/* ---------- ABA MÚSICAS ---------- */
const TABS_KEY = 'braco-tabs', LINKS_KEY = 'braco-links', DRAFT_KEY = 'braco-tab-draft';
const loadJson = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return Array.isArray(v) ? v : d; } catch { return d; } };
const saveJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const validLink = l => !!l && typeof l.name === 'string' && typeof l.url === 'string' && /^https?:\/\//i.test(l.url);
let myTabs = loadJson(TABS_KEY, []).filter(validTab), myLinks = loadJson(LINKS_KEY, []).filter(validLink);
const loadDraft = () => { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); return d && validTab({ ...d, id: d.id || 'x' }) && d.ev.length ? d : null; } catch { return null; } };
state.m = { sel: { src: 'ready', id: SONGS[0].id }, ed: null, q: '', msg: '', tr: 0, from: -1, draft: loadDraft() };
const songMemo = {};
const cloneEv = ev => ev.map(e => ({ n: e.n.map(p => [...p]), d: e.d, ...(e.label ? { label: e.label } : {}) }));
function currentSong() {
  const m = state.m;
  if (m.ed) return m.ed;
  if (m.sel.src === 'mine') { const t = myTabs.find(x => x.id === m.sel.id); if (t) return { ...t, mine: true }; m.sel = { src: 'ready', id: SONGS[0].id }; }
  const s = SONGS.find(x => x.id === m.sel.id) || SONGS[0];
  return songMemo[s.id] || (songMemo[s.id] = { ...s, ev: s.tab ? parseTab(s.tab) : parseSong(s.notes), ready: true });
}
// o que aparece e toca: a música no tom escolhido (fora do editor, mudar o tom não mexe na música guardada)
const shownEv = song => (state.m.ed || !state.m.tr ? song.ev : transposeEv(song.ev, state.m.tr) || song.ev);
const DURS = [[0.25, 'Semicolcheia (¼)'], [0.5, '♪ Colcheia (½)'], [1, '♩ Semínima (1)'], [2, 'Mínima (2)'], [4, 'Semibreve (4)']];
const DOTTED = [0.375, 0.75, 1.5, 3, 6];
const edDur = ed => ed.dur * (ed.dot ? 1.5 : 1);

// guardar no navegador e, com o servidor do app ligado, também lá (não some se o navegador apagar os dados)
let tabSync = null;
function saveTabs() {
  const ok = saveJson(TABS_KEY, myTabs) & saveJson(LINKS_KEY, myLinks);
  if (conta.usuario) { clearTimeout(tabSync); tabSync = setTimeout(() => api.gravarMusicas(myTabs, myLinks).catch(() => {}), 600); }
  return !!ok;
}
async function puxarMusicas() {
  try {
    const d = await api.lerMusicas();
    const srv = Array.isArray(d.musicas) ? d.musicas.filter(validTab) : [], srvL = Array.isArray(d.links) ? d.links.filter(validLink) : [];
    const ids = new Set(srv.map(t => t.id)), urls = new Set(srvL.map(l => l.url));
    const extra = myTabs.filter(t => !ids.has(t.id)), extraL = myLinks.filter(l => !urls.has(l.url));
    myTabs = [...srv, ...extra]; myLinks = [...srvL, ...extraL];
    saveJson(TABS_KEY, myTabs); saveJson(LINKS_KEY, myLinks);
    if (d.musicas == null || extra.length || extraL.length) await api.gravarMusicas(myTabs, myLinks);
    if (state.tab === 'musicas' && !state.m.ed) keepScroll(renderMusicas);
  } catch {}
}

// editor: cada mudança guarda o estado anterior (Desfazer) e um rascunho (se o navegador fechar, nada se perde)
const edSnap = ed => JSON.stringify([ed.name || '', ed.bpm, ed.beats, ed.ev]);
const edDirty = () => { const ed = state.m.ed; return !!ed && ed.ev.length > 0 && edSnap(ed) !== ed.orig; };
function saveDraft() {
  const ed = state.m.ed;
  try {
    if (edDirty()) localStorage.setItem(DRAFT_KEY, JSON.stringify({ id: ed.id, name: ed.name, bpm: ed.bpm, beats: ed.beats, pickup: ed.pickup || 0, ev: ed.ev }));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {}
}
const dropDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch {} state.m.draft = null; };
function startEdit(base, dirty = false) {
  const m = state.m;
  stopScore();
  m.ed = { id: base.id || null, name: base.name || '', bpm: base.bpm || 90, beats: base.beats || 4, pickup: base.pickup || 0, ev: cloneEv(base.ev || []), dur: 1, dot: false, chord: false, sel: -1, hist: [] };
  m.ed.orig = dirty ? '' : edSnap(m.ed);
  m.msg = ''; m.draft = null; m.delArm = null; m.from = -1;
  renderMusicas(); jumpTo('mHead');
}
function edChange(fn) {
  const ed = state.m.ed;
  ed.hist.push(cloneEv(ed.ev)); if (ed.hist.length > 300) ed.hist.shift();
  fn(ed);
  if (ed.sel >= ed.ev.length) ed.sel = -1;
  state.m.msg = ''; state.m.clearArm = false;
  keepScroll(renderMusicas);
}
function exitEdit(then) {
  stopScore(); dropDraft();
  state.m.ed = null; state.m.clearArm = false;
  if (then) then(); else { renderMusicas(); jumpTo('mHead'); }
}
function saveEdit() {
  const m = state.m, ed = m.ed;
  if (!ed.ev.length) { m.msg = 'Ponha pelo menos uma nota antes de guardar.'; renderMusicas(); return false; }
  const t = { id: ed.id || 't' + Date.now().toString(36), name: (ed.name || '').trim() || 'Minha música', bpm: ed.bpm, beats: ed.beats, pickup: ed.pickup || 0, ev: ed.ev };
  myTabs = myTabs.some(x => x.id === t.id) ? myTabs.map(x => (x.id === t.id ? t : x)) : [...myTabs, t];
  m.msg = saveTabs() ? `Guardada em As minhas: ${t.name}.` : 'Não deu para guardar neste navegador.';
  stopScore(); dropDraft();
  m.ed = null; m.sel = { src: 'mine', id: t.id }; m.tr = 0; m.from = -1;
  renderMusicas();
  return true;
}
// Voltar: sem mudanças sai direto; com mudanças pergunta antes (guardar, perder ou continuar)
let leaveThen = null;
const leaveDlg = $('mLeaveDlg');
const closeLeave = () => { if (leaveDlg.close) leaveDlg.close(); else leaveDlg.removeAttribute('open'); };
function askLeave(then) {
  if (!edDirty()) return exitEdit(then);
  leaveThen = then || null;
  if (leaveDlg.showModal) leaveDlg.showModal(); else leaveDlg.setAttribute('open', '');
}
$('mLvStay').onclick = closeLeave;
$('mLvDrop').onclick = () => { closeLeave(); exitEdit(leaveThen); };
$('mLvSave').onclick = () => { closeLeave(); if (saveEdit() && leaveThen) leaveThen(); };

function renderMusicas() {
  const m = state.m, song = currentSong(), ed = m.ed, ev = shownEv(song);
  const seg = (arr, cur, attr) => arr.map(([v, l]) => `<button type="button" data-${attr}="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('');
  // cabeçalho: nome, o que dá para fazer com ela e o tom
  const tr = ed ? 0 : m.tr;
  $('mHead').innerHTML = (ed
    ? `<p class="mbtns"><button type="button" class="back" id="mBack">← Voltar</button></p>` +
      `<h2>${ed.id ? 'Mudando' : 'Escrevendo'}: <input id="mName" value="${esc(ed.name)}" maxlength="60" placeholder="Nome da música" aria-label="Nome da música"></h2>`
    : `<h2>${esc(song.name)}</h2><p class="hint">${song.ready ? esc(song.by) + ' · melodia de domínio público' : 'Escrita por você'}</p>`) +
    (m.msg ? `<p class="emsg">${esc(m.msg)}</p>` : '') +
    (!ed && m.draft ? `<div class="mdraft"><p>📝 Ficou uma música sem guardar: <b>${esc(m.draft.name || 'sem nome')}</b> (${m.draft.ev.length} notas).</p>` +
      `<p class="mbtns"><button type="button" class="play" id="mDraftGo">Continuar escrevendo</button> <button type="button" class="link danger" id="mDraftDrop">${m.dropArm ? 'Toque de novo para jogar fora' : 'Jogar fora'}</button></p></div>` : '') +
    (ed ? '' : '<p class="mbtns">' + (song.ready ? '<button type="button" class="link" id="mCopy">Mudar esta música (faz uma cópia sua)</button>'
      : '<button type="button" class="link" id="mEditB">Mudar</button> <button type="button" class="link danger" id="mDel">Excluir</button>') +
      ' <button type="button" class="link" id="mPrint">🖨 Imprimir</button> <button type="button" class="link" id="mOpen">📂 Abrir arquivo de música</button>' +
      '<input type="file" id="mOpenF" accept=".mid,.midi,audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" hidden> <button type="button" class="play" id="mNew">+ Escrever uma música</button></p>') +
    (!ed && m.imp ? impHtml(m.imp) : '') +
    `<div class="roots preg"><b>Mudar o tom:</b> <button type="button" data-tr="-12">▼ Oitava</button><button type="button" data-tr="-1">▼ ½ tom</button>` +
    (ed ? '' : `<button type="button" data-tr="0" class="${tr ? '' : 'on'}">${tr ? 'Voltar ao original' : 'Original'}</button>`) +
    `<button type="button" data-tr="1">▲ ½ tom</button><button type="button" data-tr="12">▲ Oitava</button>` +
    (tr ? ` <span class="hint">${tr > 0 ? '+' : ''}${tr} meio${Math.abs(tr) > 1 ? 's' : ''}-tom</span>` : '') + '</div>';
  if ($('mName')) $('mName').oninput = e => { ed.name = e.target.value; saveDraft(); };
  if ($('mBack')) $('mBack').onclick = () => askLeave();
  if ($('mDraftGo')) $('mDraftGo').onclick = () => startEdit(m.draft, true);
  if ($('mDraftDrop')) $('mDraftDrop').onclick = () => { if (!m.dropArm) { m.dropArm = true; keepScroll(renderMusicas); return; } m.dropArm = false; dropDraft(); keepScroll(renderMusicas); };
  if ($('mCopy')) $('mCopy').onclick = () => startEdit({ name: song.name + ' (minha)', bpm: song.bpm, beats: song.beats, pickup: song.pickup, ev }, true);
  if ($('mEditB')) $('mEditB').onclick = () => startEdit({ ...song, ev }, !!tr);
  if ($('mDel')) $('mDel').onclick = () => {
    if (m.delArm !== song.id) { m.delArm = song.id; m.msg = 'Toque em Excluir de novo para apagar de vez.'; renderMusicas(); return; }
    myTabs = myTabs.filter(x => x.id !== song.id); saveTabs(); m.sel = { src: 'ready', id: SONGS[0].id }; m.delArm = null; m.tr = 0; m.from = -1; m.msg = 'Música excluída.'; renderMusicas();
  };
  if ($('mNew')) $('mNew').onclick = () => startEdit({});
  bindImport();
  if ($('mPrint')) $('mPrint').onclick = () => printSong(song, ev);
  $('mHead').querySelectorAll('[data-tr]').forEach(b => b.onclick = () => {
    const k = +b.dataset.tr;
    if (ed) {
      const t = transposeEv(ed.ev, k);
      if (!t) { m.msg = 'Não dá: alguma nota ia sair do violão.'; keepScroll(renderMusicas); return; }
      edChange(ed => { ed.ev = t; }); return;
    }
    const nt = k === 0 ? 0 : m.tr + k;
    if (nt && !transposeEv(song.ev, nt)) { m.msg = 'Não dá: alguma nota ia sair do violão.'; keepScroll(renderMusicas); return; }
    stopScore(); m.tr = nt; m.msg = ''; keepScroll(renderMusicas);
  });

  // braço: no editor, toque numa casa para pôr a nota; tocando, acende a nota da vez
  const paintBoard = i => {
    const at = i >= 0 ? i : ed ? (ed.sel >= 0 ? ed.sel : ev.length - 1) : m.from >= 0 ? m.from : 0;
    const e = ev[at];
    drawBoard($('mBoard'), 24, { inScale: new Set(), names: null, rootPc: -1, all: !!ed, mark: new Set(e ? e.n.map(([s, f]) => s + ',' + f) : []),
      onPick: ed ? sf => addTabNote(sf.split(',').map(Number)) : null });
  };
  paintBoard(-1);
  $('mLegend').innerHTML = ed
    ? (ed.sel >= 0 ? `<b>Nota ${ed.sel + 1} marcada</b> (em verde). As casas que você tocar entram logo depois dela.`
      : '<b>Toque nas casas do braço</b> para pôr as notas, uma depois da outra. A verde é a última que você pôs.')
    : m.from >= 0 ? `Nota ${m.from + 1} marcada: o <b>Tocar</b> começa nela. <button type="button" class="link" id="mFromClr">Tocar do começo</button>`
      : 'Em verde: a nota que está tocando. Toque numa nota da tablatura para ouvir só ela.';
  if ($('mFromClr')) $('mFromClr').onclick = () => { m.from = -1; stopScore(); keepScroll(renderMusicas); };

  // ferramentas do editor, logo abaixo do braço
  $('mEdit').hidden = !ed;
  if (ed) {
    const sel = ed.sel >= 0 ? ed.ev[ed.sel] : null;
    const sd = sel ? sel.d : edDur(ed), dot = DOTTED.includes(sd), base = dot ? sd / 1.5 : sd;
    $('mEdit').innerHTML =
      (sel ? `<div class="msel"><b>Nota ${ed.sel + 1} marcada:</b> <button type="button" id="mSelDel" class="danger">Apagar esta</button><button type="button" id="mSelOff">Desmarcar</button>` +
        '<span class="hint">A duração escolhida abaixo muda esta nota.</span></div>' : '') +
      `<div class="roots preg"><b>${sel ? 'Duração desta nota' : 'Duração da próxima nota'}:</b> ${seg(DURS, base, 'du')}</div>` +
      `<div class="roots preg"><b>Com ponto (mais a metade):</b> ${seg([['0', 'Não'], ['1', 'Sim']], dot ? '1' : '0', 'dot')}</div>` +
      `<div class="roots preg"><b>Notas juntas (acorde):</b> ${seg([['0', 'Não'], ['1', 'Sim']], ed.chord ? '1' : '0', 'ch')}</div>` +
      `<div class="roots preg"><button type="button" id="mRest">Pôr uma pausa</button><button type="button" id="mUndo"${ed.hist.length ? '' : ' disabled'}>↶ Desfazer</button>` +
      `<button type="button" id="mClear" class="danger">${m.clearArm ? 'Toque de novo: apagar tudo' : 'Apagar tudo'}</button></div>` +
      `<div class="roots preg"><b>Andamento:</b> ${seg([[60, 'Lento'], [80, 'Médio'], [100, 'Animado'], [120, 'Rápido']], ed.bpm, 'bp')}</div>` +
      `<div class="roots preg"><b>Compasso:</b> ${seg([[4, '4 tempos'], [3, '3 tempos (valsa)'], [2, '2 tempos (marcha)']], ed.beats, 'bt')}</div>` +
      `<p class="mbtns"><button type="button" class="play" id="mSave">Guardar</button> <button type="button" class="back" id="mBack2">← Voltar</button></p>` +
      '<p class="hint">Toque numa nota da tablatura para marcar: dá para apagar, mudar a duração ou pôr notas no meio. "Notas juntas: Sim" põe as notas na mesma coluna, formando um acorde. O que você escreve fica guardado como rascunho até tocar em Guardar.</p>';
    const E = $('mEdit');
    const setDur = (dur, dotted) => {
      if (sel) edChange(ed => { ed.ev[ed.sel].d = dur * (dotted ? 1.5 : 1); });
      else { ed.dur = dur; ed.dot = dotted; keepScroll(renderMusicas); }
    };
    E.querySelectorAll('[data-du]').forEach(b => b.onclick = () => setDur(+b.dataset.du, dot));
    E.querySelectorAll('[data-dot]').forEach(b => b.onclick = () => setDur(base, b.dataset.dot === '1'));
    E.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { ed.chord = b.dataset.ch === '1'; keepScroll(renderMusicas); });
    E.querySelectorAll('[data-bp]').forEach(b => b.onclick = () => { ed.bpm = +b.dataset.bp; saveDraft(); keepScroll(renderMusicas); });
    E.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { ed.beats = +b.dataset.bt; saveDraft(); keepScroll(renderMusicas); });
    if (sel) {
      $('mSelDel').onclick = () => edChange(ed => { ed.ev.splice(ed.sel, 1); ed.sel = Math.min(ed.sel, ed.ev.length - 1); });
      $('mSelOff').onclick = () => { ed.sel = -1; keepScroll(renderMusicas); };
    }
    $('mRest').onclick = () => edChange(ed => { const at = ed.sel >= 0 ? ed.sel + 1 : ed.ev.length; ed.ev.splice(at, 0, { n: [], d: edDur(ed) }); if (ed.sel >= 0) ed.sel = at; });
    $('mUndo').onclick = () => { if (!ed.hist.length) return; ed.ev = ed.hist.pop(); if (ed.sel >= ed.ev.length) ed.sel = -1; m.msg = ''; keepScroll(renderMusicas); };
    $('mClear').onclick = () => { if (!ed.ev.length) return; if (!m.clearArm) { m.clearArm = true; keepScroll(renderMusicas); return; } edChange(ed => { ed.ev = []; ed.sel = -1; }); };
    $('mSave').onclick = saveEdit;
    $('mBack2').onclick = () => askLeave();
    saveDraft();
  }

  const from = ed ? Math.max(0, ed.sel) : Math.max(0, m.from);
  scoreBox($('mScore'), ev, { bpm: ed ? ed.bpm : song.bpm, beats: song.beats, pickup: song.pickup || 0, from, sel: ed ? ed.sel : m.from, onStep: i => paintBoard(i),
    onPick: i => {
      const e = ev[i]; if (!e) return;
      if (e.n.length === 1) playNote(midiOf(e.n[0])); else if (e.n.length) strum(eventFrets(e));
      if (ed) { stopScore(); ed.sel = ed.sel === i ? -1 : i; keepScroll(renderMusicas); return; }
      m.from = m.from === i ? -1 : i; stopScore(); keepScroll(renderMusicas);
    } });

  // listas
  const card = (src, id, name, sub) => `<button type="button" class="pcard${!ed && m.sel.src === src && m.sel.id === id ? ' active' : ''}" data-src="${src}" data-id="${esc(id)}"><b>🎵 ${esc(name)}</b><span>${esc(sub)}</span></button>`;
  $('mList').innerHTML = CATS.map(([c, title]) => `<h4 class="mcat">${title}</h4><div class="plist">` +
    SONGS.filter(s => s.cat === c).map(s => card('ready', s.id, s.name, s.by)).join('') + '</div>').join('');
  $('mMine').innerHTML = myTabs.length ? myTabs.map(t => card('mine', t.id, t.name, `${t.ev.length} notas`)).join('')
    : '<p class="hint">Ainda nenhuma. Toque em <b>+ Escrever uma música</b> ou em <b>Mudar esta música</b> numa das prontas.</p>';
  document.querySelectorAll('#mList .pcard, #mMine .pcard').forEach(b => b.onclick = () => {
    const go = () => { stopScore(); m.msg = ''; m.delArm = null; m.tr = 0; m.from = -1; m.sel = { src: b.dataset.src, id: b.dataset.id }; renderMusicas(); jumpTo('mHead'); };
    if (m.ed) askLeave(go); else go();
  });
  // cópia num arquivo: para guardar num pen drive ou passar para outro computador
  $('mBackup').innerHTML = '<button type="button" class="link" id="mExport">💾 Guardar cópia no computador</button> <button type="button" class="link" id="mImport">📂 Abrir uma cópia</button>' +
    '<input type="file" id="mFile" accept=".json,application/json" hidden>';
  $('mExport').onclick = () => {
    const blob = new Blob([JSON.stringify({ tipo: 'braco-musicas', versao: 1, musicas: myTabs, links: myLinks }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'minhas-musicas.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $('mImport').onclick = () => $('mFile').click();
  $('mFile').onchange = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    let d; try { d = JSON.parse(await f.text()); } catch { d = null; }
    const tabs = (Array.isArray(d) ? d : d && d.musicas) || [], links = (d && d.links) || [];
    const ok = Array.isArray(tabs) ? tabs.filter(validTab) : [], okL = Array.isArray(links) ? links.filter(validLink) : [];
    const ids = new Set(myTabs.map(t => t.id)), urls = new Set(myLinks.map(l => l.url));
    const novas = ok.filter(t => !ids.has(t.id)), novosL = okL.filter(l => !urls.has(l.url));
    myTabs = [...myTabs, ...novas]; myLinks = [...myLinks, ...novosL];
    if (novas.length || novosL.length) saveTabs();
    m.msg = !d ? 'Esse arquivo não é uma cópia do app.' : `Cópia aberta: ${novas.length} música${novas.length === 1 ? '' : 's'} e ${novosL.length} link${novosL.length === 1 ? '' : 's'} novos.`;
    renderMusicas(); jumpTo('mHead');
  };

  // procurar na internet: as páginas abrem fora do app; o link pode ficar guardado aqui
  $('mNet').innerHTML = '<h3 class="first">Procurar na internet</h3>' +
    `<div class="mnet"><input id="mQ" type="search" placeholder="Nome da música ou do artista" value="${esc(m.q)}" enterkeyhint="search"></div>` +
    '<div class="roots preg">' + SEARCH_SITES.map((x, i) => `<button type="button" data-site="${i}" title="${esc(x.hint)}">${esc(x.name)}</button>`).join('') + '</div>' +
    '<p class="hint">Abre a página do site com a busca pronta, fora do app. As tablaturas de músicas conhecidas têm dono (direito autoral), por isso o app não copia: guarde o link abaixo para achar de novo.</p>' +
    '<h3>Meus links</h3>' +
    (myLinks.length ? '<div class="mlinks">' + myLinks.map((l, i) => `<p><a href="${esc(l.url)}" target="_blank" rel="noopener">🔗 ${esc(l.name)}</a> <button type="button" class="link danger" data-ldel="${i}">tirar</button></p>`).join('') + '</div>' : '<p class="hint">Nenhum link guardado.</p>') +
    '<div class="mnet"><input id="mLN" placeholder="Nome (ex.: Asa Branca, tablatura)" maxlength="80"><input id="mLU" placeholder="Endereço (cole aqui o link da página)"><button type="button" id="mLAdd">Guardar link</button></div>';
  $('mQ').oninput = e => { m.q = e.target.value; };
  $('mNet').querySelectorAll('[data-site]').forEach(b => b.onclick = () => {
    const q = (m.q || '').trim() || song.name || '';
    window.open(SEARCH_SITES[+b.dataset.site].url(q), '_blank', 'noopener');
  });
  $('mNet').querySelectorAll('[data-ldel]').forEach(b => b.onclick = () => { myLinks.splice(+b.dataset.ldel, 1); saveTabs(); keepScroll(renderMusicas); });
  $('mLAdd').onclick = () => {
    let url = $('mLU').value.trim(); const name = $('mLN').value.trim() || url;
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    myLinks.push({ name, url }); saveTabs(); keepScroll(renderMusicas);
  };
}
// abrir arquivo de música: MIDI lê as notas; áudio tira a melodia ouvindo (uma nota por vez)
function impHtml(im) {
  const seg = (arr, cur, attr) => arr.map(([v, l]) => `<button type="button" data-${attr}="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('');
  const head = `<p><b>📂 ${esc(im.name)}</b> — ${im.kind === 'midi' ? 'arquivo MIDI (notas)' : 'gravação de áudio'}</p>`;
  const body = im.kind === 'midi'
    ? (im.data.tracks.length > 1 ? `<div class="roots preg"><b>Trilha (instrumento):</b> ${seg(im.data.tracks.map((t, i) => [i, `${esc(t.name)} (${t.notes.length} notas)`]), im.track, 'itr')}</div>` : '') +
      `<div class="roots preg"><b>Pegar:</b> ${seg([['mel', 'Só a melodia'], ['all', 'Melodia e acordes']], im.mode, 'imo')}</div>` +
      '<p class="hint">"Só a melodia" pega a nota mais aguda de cada momento, mais fácil de tocar. Notas muito graves ou agudas mudam de oitava para caber no violão.</p>'
    : `<div class="roots preg"><b>Andamento da música:</b> ${seg([[60, 'Lento'], [80, 'Médio'], [100, 'Animado'], [120, 'Rápido']], im.bpm, 'ibp')}</div>` +
      '<p class="hint">O app ouve a gravação e tira a <b>melodia, uma nota por vez</b> (até 3 minutos). Sai melhor com voz, assobio ou um instrumento sozinho. Com banda inteira ou acordes, muitas notas saem erradas: confira ouvindo e corrija no editor.</p>';
  return `<div class="mimp box">${head}${body}<p class="mbtns"><button type="button" class="play" id="mImpGo"${im.busy ? ' disabled' : ''}>Transformar em tablatura e partitura</button> ` +
    `<button type="button" class="link" id="mImpX">Cancelar</button> <span class="hint" id="mImpProg">${esc(im.prog || '')}</span></p></div>`;
}
function bindImport() {
  const m = state.m;
  if ($('mOpen')) $('mOpen').onclick = () => $('mOpenF').click();
  if ($('mOpenF')) $('mOpenF').onchange = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const name = f.name.replace(/\.[^.]+$/, ''), buf = await f.arrayBuffer();
    stopScore(); m.msg = '';
    if (/\.midi?$/i.test(f.name) || /^MThd/.test(String.fromCharCode(...new Uint8Array(buf.slice(0, 4))))) {
      try {
        const data = parseMidi(new Uint8Array(buf));
        const track = data.tracks.reduce((b, t, i) => (t.notes.length > data.tracks[b].notes.length ? i : b), 0);
        m.imp = { kind: 'midi', name, data, track, mode: 'mel' };
      } catch (err) { m.imp = null; m.msg = err.message; }
    } else m.imp = { kind: 'audio', name, data: buf, bpm: 80 };
    renderMusicas(); jumpTo('mHead');
  };
  const im = m.imp; if (!im || !$('mImpGo')) return;
  const H = $('mHead');
  H.querySelectorAll('[data-itr]').forEach(b => b.onclick = () => { im.track = +b.dataset.itr; keepScroll(renderMusicas); });
  H.querySelectorAll('[data-imo]').forEach(b => b.onclick = () => { im.mode = b.dataset.imo; keepScroll(renderMusicas); });
  H.querySelectorAll('[data-ibp]').forEach(b => b.onclick = () => { im.bpm = +b.dataset.ibp; keepScroll(renderMusicas); });
  $('mImpX').onclick = () => { im.cancel = true; m.imp = null; renderMusicas(); };
  $('mImpGo').onclick = async () => {
    const done = (ev, bpm, beats, extra) => {
      if (m.imp !== im) return;
      m.imp = null;
      if (!ev.length) { m.msg = 'Não achei notas para transformar neste arquivo.'; renderMusicas(); return; }
      startEdit({ name: im.name, bpm, beats, ev }, true);
      m.msg = `Pronto: ${ev.length} notas${extra || ''}. Toque em Tocar para ouvir, corrija o que precisar e toque em Guardar.`;
      renderMusicas();
    };
    if (im.kind === 'midi') {
      const d = im.data, r = notesToEvents(d.tracks[im.track].notes, d.ppq, { melody: im.mode === 'mel', beats: d.beats });
      return done(r.ev, Math.max(40, Math.min(200, d.bpm)), d.beats);
    }
    // áudio: abre, deixa em mono e taxa baixa (mais rápido), e ouve aos pedaços para a tela não travar
    const prog = t => { im.prog = t; const el = $('mImpProg'); if (el) el.textContent = t; };
    im.busy = true; $('mImpGo').disabled = true; prog('Abrindo a gravação…');
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC(), dec = await ctx.decodeAudioData(im.data.slice(0)); ctx.close?.();
      const SR = 11025, dur = Math.min(dec.duration, 180);
      const off = new OfflineAudioContext(1, Math.ceil(dur * SR), SR), src = off.createBufferSource();
      src.buffer = dec; src.connect(off.destination); src.start();
      const x = (await off.startRendering()).getChannelData(0);
      const hop = 256, step = hop * 300, frames = [];
      for (let i = 0; i < x.length; i += step) {
        if (im.cancel) return;
        frames.push(...pitchFrames(x, SR, { hop, from: i, to: Math.min(x.length, i + step - hop) }));
        prog(`Ouvindo a música… ${Math.min(100, Math.round((i + step) / x.length * 100))}%`);
        await new Promise(r => setTimeout(r, 0));
      }
      const notes = framesToNotes(frames, hop / SR);
      const r = notesToEvents(notes, 60 / im.bpm, { melody: true, beats: 4 });
      done(r.ev, im.bpm, 4, dec.duration > 180 ? ' (só os 3 primeiros minutos)' : '');
    } catch {
      im.busy = false; prog('');
      m.msg = 'Não consegui abrir esta gravação. Tente um arquivo MP3 ou WAV.'; m.imp = null; renderMusicas();
    }
  };
}
function addTabNote(p) {
  const ed = state.m.ed; if (!ed) return;
  const at = ed.sel >= 0 ? ed.sel : ed.ev.length - 1, cur = ed.ev[at];
  edChange(ed => {
    if (ed.chord && cur && cur.n.length && !cur.n.some(q => q[0] === p[0])) cur.n.push(p);
    else { ed.ev.splice(at + 1, 0, { n: [p], d: edDur(ed) }); if (ed.sel >= 0) ed.sel = at + 1; }
  });
}
// imprimir: abre a partitura e a tablatura numa página limpa, em preto e branco
function printSong(song, ev) {
  const w = window.open('', '_blank');
  if (!w) { state.m.msg = 'O navegador não deixou abrir a página de imprimir.'; keepScroll(renderMusicas); return; }
  const css = 'body{font-family:system-ui,sans-serif;margin:24px;color:#000}h1{font-size:22px;margin:0 0 2px}p{margin:0 0 14px;color:#444}' +
    'svg{width:100%;height:auto}.sl,.bl{stroke:#555;stroke-width:1}.bl.end{stroke-width:3}.clef{font-size:46px}.oct{font-size:10px}' +
    '.tabl{font-size:14px;font-weight:700;text-anchor:middle;fill:#555}.tbg{fill:#fff}.tn{font-size:14px;font-weight:700;text-anchor:middle}' +
    '.tr{font-size:18px;text-anchor:middle}.nh{fill:#000;stroke:#000}.nh.hol{fill:none;stroke-width:1.6}.stem,.flag{stroke:#000;stroke-width:1.4;fill:none}' +
    '.acc{font-size:16px;text-anchor:middle}.rest{font-size:22px;text-anchor:middle}.hit{fill:none}' +
    '.nm{font-size:13px;font-weight:700;text-anchor:middle}.ct{font-size:12px;text-anchor:middle;fill:#555}.ct.one{font-weight:700;fill:#000}.tstr{font-size:11px;font-weight:700;text-anchor:middle;fill:#555}';
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(song.name)}</title><style>${css}</style></head><body>` +
    `<h1>${esc(song.name)}</h1><p>${song.ready ? esc(song.by) : 'Braço e Escalas'}${state.m.tr ? ` · tom mudado (${state.m.tr > 0 ? '+' : ''}${state.m.tr} meios-tons)` : ''}</p>` +
    scoreSvg(ev, { beats: song.beats || 4, pickup: song.pickup || 0, sharps: state.sharps, width: 1000, names: state.so.names || null, count: state.so.count, strings: state.so.strings }) + '</body></html>');
  w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 400);
}

/* ---------- ABA ARPEJO ---------- */
// mesma ordem da aba Escalas: título, explicação com o botão de ouvir, opções, braço, acordes do campo
state.atype = 'maior'; state.areg = 'all'; state.aonce = '0'; state.aspeed = '0.42';
function renderArpejo() {
  const t = CHORD_TYPES[state.atype], root = state.root;
  const pcs = t.iv.map(i => (root + i) % 12), cn = spelledChord(root, t.iv, state.sharps, t.letters), names = nameMap(pcs, cn);
  const nome = cn[0] + t.suffix;
  $('atype').value = state.atype; $('areg').value = state.areg; $('aonce').value = state.aonce; $('aspeed').value = state.aspeed;
  $('aTitle').textContent = `Arpejo de ${nome}  (${ptOf(cn[0])}, ${t.label.toLowerCase()})`;
  $('aInfo').innerHTML =
    `<p>Notas: <b>${cn.join(' - ')}</b> (${intervalNames(t).join(' · ')}) ${playBtn('aPlay', 'Ouvir o arpejo')}</p>` +
    '<p class="hint"><b>Arpejo</b> é tocar as notas do acorde uma de cada vez, em vez de todas juntas. O botão toca subindo e descendo.</p>';
  $('aPlay').onclick = () => {
    const up = [...t.iv.map(i => 48 + root + i), 48 + root + 12], down = up.slice(0, -1).reverse();
    sequence([...up, ...down], +state.aspeed);
  };
  const range = state.areg !== 'all' ? state.areg.split('-').map(Number) : null;
  drawBoard($('aboard'), 24, { inScale: new Set(pcs), names, rootPc: root, all: false, range,
    only: state.aonce !== '0' ? oneOctave(root, pcs, ...(range || [0, 24]), +state.aonce) : null });
  {
    const rg = range || [0, 24], oct = state.aonce === '2' ? 2 : 1;
    const pos = [...oneOctave(root, pcs, rg[0], rg[1], oct + 1)].map(k => k.split(',').map(Number));
    const lo = Math.min(...pos.map(midiOf)), sel = pos.filter(p => midiOf(p) <= lo + 12 * oct);
    $('aScoreBox').hidden = !sel.length;
    if (sel.length) scoreBox($('aScore'), upDown(sel), { bpm: 80, spell: pc => names.get(pc) });
  }
  // arpejos do campo harmônico maior da nota escolhida: tocar num troca o arpejo
  // o tom do campo fica parado ao tocar num acorde dele (só muda pela Nota lá em cima)
  const key = state.akey ?? root, sp = spelledScale(key, 'Maior', state.sharps);
  const f = harmonicField(key, 'Maior', state.sharps).map(c => ({ name: c.chord, roman: c.roman, rootPc: c.notes[0], type: c.type }));
  const cur = f.findIndex(c => c.rootPc === root && c.type === state.atype);
  $('aChords').innerHTML = `<h3>Arpejos do campo de ${esc(sp[0])} maior</h3>` + seqCards(f, cur) +
    `<p class="hint">Toque num acorde para ver e ouvir o arpejo dele. Para mudar o tom, escolha outra <b>Nota</b> lá em cima.</p>`;
  $('aChords').querySelectorAll('.pc').forEach(b => b.onclick = () => {
    const c = f[+b.dataset.i]; state.akey = key; state.root = state.roots.arpejo = c.rootPc; state.atype = c.type; $('root').value = state.root;
    keepScroll(renderArpejo); refreshDropdowns();
    const tt = CHORD_TYPES[c.type]; sequence([...tt.iv.map(i => 48 + c.rootPc + i), 60 + c.rootPc], +state.aspeed);
  });
}

/* ---------- ABA CAMPOS ---------- */
function renderCampos() {
  const sel = state.fsel;
  // Desenho e Tocar tudo em, como em Progressões
  const fk = state.fkind || 'normal', fr = state.freg || '';
  $('fOpts').innerHTML = '<div class="roots preg"><b>Desenho:</b> ' + [['normal', 'Normal'], ['ten', 'Com tensão (jazz)'], ['pow', 'Power chord (rock)'], ['tri', 'Tríade (3 cordas)']]
      .map(([k, l]) => `<button type="button" data-fk="${k}" class="${k === fk ? 'on' : ''}">${l}</button>`).join('') + '</div>' +
    '<div class="roots preg"><b>Tocar tudo em:</b> ' + [['', 'Normal'], ['1', 'Início (1–4)'], ['2', 'Meio (5–8)'], ['3', 'Agudo (9–12)'], ...REG_HIGH]
      .map(([k, l]) => `<button type="button" data-fr="${k}" class="${k === fr ? 'on' : ''}">${l}</button>`).join('') + '</div>' +
    (fk === 'ten' ? '<p class="hint">Com tensão: cada acorde ganha a sétima (vira tétrade, acorde de 4 notas), como no jazz e na bossa (Cmaj7, Dm7, G7…).</p>'
      : fk === 'pow' ? '<p class="hint">Power chord: só a nota base e a quinta, o som forte do rock. Diminutos e aumentados não têm essa quinta, por isso ficam como tríade.</p>'
      : fk === 'tri' ? '<p class="hint">Tríade: o acorde em só 3 cordas, som leve.</p>' : '');
  $('fOpts').querySelectorAll('[data-fk]').forEach(b => b.onclick = () => { state.fkind = b.dataset.fk; renderCampos(); });
  $('fOpts').querySelectorAll('[data-fr]').forEach(b => b.onclick = () => { state.freg = b.dataset.fr; renderCampos(); });
  $('fieldCards').classList.toggle('ten', fk === 'ten'); // nomes longos (Bm7(b5)): 4 por linha para não encavalar
  // o campo escolhido abre embaixo de todos os cartões: os 7 acordes lado a lado, com o desenho de cada um
  const sname = sel && sel.scale;
  parkFOpts(); // tira as opções de dentro do quadro antes de redesenhar
  $('fieldCards').innerHTML = Object.keys(SCALES).map(name => {
    const f = fieldOf(name);
    if (!f) return '';
    const cells = f.map((c, i) => {
      const on = sel && sel.scale === name && sel.idx === i;
      return `<button type="button" class="cell ${on ? 'on' : ''} ${i === 0 ? 'root' : ''}" data-i="${i}" data-s="${name}" title="${c.chord} (${c.roman})"><b>${c.chord}</b><small>${c.roman}</small></button>`;
    }).join('');
    const card = `<div class="scard${name === sname ? ' active' : ''}"><div class="name">${spelledScale(state.root, name, state.sharps)[0]} ${name}</div><div class="row">${cells}</div></div>`;
    return card;
  }).join('') + (sel ? fieldRow(fieldOf(sname), sel.idx, sname) : ''); // os cartões todos em cima; o detalhe abre embaixo deles
  placeFOpts();
  document.querySelectorAll('#fieldCards .cell').forEach(c => c.onclick = () => pickField(c.dataset.s, +c.dataset.i, true));
  $('fpanel').hidden = true;
  document.body.classList.remove('sheet-open');
  if (sel) bindFrow();
}
// tocar num acorde do campo: na mesma escala só troca o quadro de baixo (a tela não se mexe)
function pickField(name, i, fromCell) {
  const sel = state.fsel, same = sel && sel.scale === name && sel.idx === i && fromCell;
  state.fsel = same ? null : { scale: name, idx: i }; state.fshape = null;
  if (!same) { const f = fieldOf(name)[i]; strumV(fieldShapes(f)[0] || bestVoicing(f.notes[0], f.type)); }
  tabJump = true;
  if (!same && sel && sel.scale === name && $('frow')) {
    // o que foi tocado fica no mesmo lugar da tela (a fila de desenhos ou o cartão da escala)
    const anchor = () => fromCell ? document.querySelector(`#fieldCards .cell[data-s="${CSS.escape(name)}"]`) : $('frow').querySelector('.pseq');
    const before = anchor().getBoundingClientRect().top;
    parkFOpts(); $('frow').outerHTML = fieldRow(fieldOf(name), i, name); placeFOpts();
    document.querySelectorAll(`#fieldCards .cell[data-s="${CSS.escape(name)}"]`).forEach(b => b.classList.toggle('on', +b.dataset.i === i));
    bindFrow();
    scrollBy(0, anchor().getBoundingClientRect().top - before);
    return;
  }
  campoHold(name);
}
// Desenho e Tocar tudo em: com um acorde aberto, ficam logo abaixo dos acordes (como em Escalas); senão, no alto
const parkFOpts = () => { const o = $('fOpts'); if (o.parentElement !== $('tab-campos')) document.querySelector('#tab-campos .clayout').before(o); };
const placeFOpts = () => { const slot = $('fOptsSlot'); if (slot) slot.replaceWith($('fOpts')); else parkFOpts(); };
function bindFrow() {
  const sel = state.fsel, f = fieldOf(sel.scale), c = f[sel.idx];
  $('frow').querySelectorAll('.pc').forEach(b => b.onclick = () => pickField(sel.scale, +b.dataset.i, false));
  $('fPlay').onclick = () => strumV(fieldShapes(c)[0] || bestVoicing(c.notes[0], c.type));
  $('fMore').onclick = () => goChord(c.notes[0], c.type);
  $('fClose').onclick = () => { const n = sel.scale; state.fsel = null; campoHold(n); };
  const sh = fieldShapes(c);
  if ($('fMoreShapes')) $('fMoreShapes').onclick = () => { state.fmore = !state.fmore; state.fshape = null; campoHold(sel.scale); };
  // braço inteiro do acorde escolhido; tocar numa forma acima mostra só ela (sem redesenhar a tela, para não pular)
  const t = CHORD_TYPES[c.type], rn = c.rn || c.chord.replace(/[m°+]$/, ''), names = nameMap(c.notes, spellChordFromRoot(rn, t.iv, t.letters));
  const vcs = [...$('frow').querySelectorAll('.vc')];
  const paint = () => {
    const v = state.fshape != null && sh[state.fshape];
    vcs.forEach((b, k) => b.classList.toggle('on', k === state.fshape));
    drawBoard($('fboard'), 24, { inScale: new Set(c.notes), names, rootPc: c.notes[0], all: false, exact: v ? v.frets : null, oneRow: true });
  };
  vcs.forEach(b => b.onclick = () => { state.fshape = state.fshape === +b.dataset.i ? null : +b.dataset.i; strum(sh[+b.dataset.i].frets); paint(); });
  paint();
}
// redesenha Campos sem a tela pular: o cartão da escala tocada fica no mesmo lugar da tela
const campoHold = name => {
  const q = () => document.querySelector(`#fieldCards .cell[data-s="${CSS.escape(name)}"]`);
  const before = q() ? q().getBoundingClientRect().top : null;
  renderCampos();
  const after = q() ? q().getBoundingClientRect().top : null;
  tabJump = true;
  if (before !== null && after !== null) scrollBy(0, after - before);
};
function fieldRow(f, idx, name) {
  const chords = f.map(c => {
    const t = CHORD_TYPES[c.type], rn = c.rn || c.chord.replace(/[m°+]$/, '');
    return { name: c.chord, roman: c.roman, rootPc: c.notes[0], pcs: c.notes, names: spellChordFromRoot(rn, t.iv, t.letters), v: fieldShapes(c)[0] || bestVoicing(c.notes[0], c.type) };
  });
  // mesma ordem da aba Escalas: braço, acordes, Tocar tudo em; depois as formas do acorde
  const [head, shapes] = fieldDetail(f[idx], spelledScale(state.root, name, state.sharps)[0] + ' ' + name).split('\u0000');
  return `<div class="fpanel frow" id="frow">${head}` +
    `<h3>${f[idx].chord} no braço inteiro (casas 1 a 24)</h3><div class="board-wrap fboard"><div id="fboard"></div></div>` +
    `<h3>Os ${f.length} acordes ${f.length === 7 && harmonicField(state.root, name, state.sharps) ? 'do campo' : 'da escala'}</h3>${seqCards(chords, idx)}` +
    `<div id="fOptsSlot"></div><h3>Formas de ${f[idx].chord}</h3>${shapes}</div>`;
}
// as formas mais fáceis de um acorde do campo (até 4)
// as formas de um acorde do campo, conforme o Desenho e a parte do braço escolhidos (até 4)
const fieldShapes = f => {
  const r = f.notes[0], k = state.fkind || 'normal';
  // braço inteiro (até a casa 24): a mais fácil primeiro, depois uma de cada região, subindo
  const inv = (k === 'normal' || k === 'ten') && bassShapes(r, f.type, f.bass);
  let list = inv ? inv : k === 'pow' && powOk(f.type) ? powerChords(r) : k === 'pow' ? triadsOf(r, CHORD_TYPES[f.type].iv) : k === 'tri' ? triadsOf(r, CHORD_TYPES[f.type].iv) : allPositions(r, f.type, CHORD_TYPES[f.type].iv);
  if (state.freg) { const all = list; list = filterVoicings(list, { region: state.freg, open: 'any', barre: 'any', bass: 'any', min: 0 }); if (!list.length && all.length) { list = [nearestInRegion(all, state.freg)]; list.near = true; } }
  else if (inv) list = [inv[0], ...inv.slice(1).sort((a, b) => a.minF - b.minF)];
  else if (k === 'normal' || k === 'ten') { const easy = voicingsOf(r, f.type).find(v => v.bassIsRoot); list = [easy, ...list.filter(v => v !== easy && (!easy || v.frets.join() !== easy.frets.join())).sort((a, b) => a.minF - b.minF)].filter(Boolean); }
  const out = list.slice(0, state.fmore ? 24 : 8); out.total = list.length; out.near = list.near; return out;
};
// campo harmônico (7 notas) ou, nas outras escalas, os acordes delas (os mesmos da aba Escalas); a cromática fica de fora
const fieldOf = name => {
  const f = (state.fkind === 'ten' && harmonicField7(state.root, name, state.sharps)) || scaleChords(state.root, name, state.sharps);
  return f.length ? f : null;
};
function fieldDetail(f, where) {
  const t = CHORD_TYPES[f.type], rootName = f.rn || f.chord.replace(/[m°+]$/, '');
  const cn = spellChordFromRoot(rootName, t.iv, t.letters), names = nameMap(f.notes, cn); // mesma grafia do campo (Bb em F maior)
  const shapes = fieldShapes(f);
  const more = shapes.total > 8 ? `<p class="morebtns"><span class="hint">${shapes.length} de ${shapes.total} formas</span><button type="button" class="link" id="fMoreShapes">${state.fmore ? 'Ver menos' : 'Ver mais formas'}</button></p>` : '';
  const none = !shapes.length ? '<p class="hint">Nenhuma forma deste acorde nessa parte do braço. Escolha outra em <b>Tocar tudo em</b>.</p>'
    : shapes.near ? '<p class="hint">Este acorde não tem forma nessa parte do braço; aparece a forma mais perto dela.</p>' : '';
  return `<button type="button" class="close" id="fClose" aria-label="Fechar">✕</button>
    <p><b class="big">${f.chord}</b> — ${ptOf(rootName)}, ${t.label.toLowerCase()} · grau <b>${f.roman}</b> de ${where} · notas <b>${cn.join(' - ')}</b></p>
    <p>${playBtn('fPlay', 'Ouvir')} <button type="button" class="link" id="fMore">Ver todas as formas e o braço inteiro →</button></p>
    \u0000<div class="shapes">${shapes.map((v, i) => `<button type="button" class="vc" data-i="${i}">${chordSvg(v, f.notes[0], names)}<small>${v.minF > 0 ? 'Casa ' + v.minF : 'Posição aberta'}</small></button>`).join('')}</div>${more}${none}`;
}
function clearChordFilters() {
  state.cf = { region: 'all', open: 'any', barre: 'any', bass: 'root', min: 4 };
  [['region', 'all'], ['copen', 'any'], ['cbarre', 'any'], ['cbass', 'root'], ['cmin', '4']].forEach(([id, v]) => setSeg(id, v));
  refreshDropdowns();
}
function goChord(pc, type) {
  state.croot = pc; state.ctype = type; state.cvoice = null; clearChordFilters();
  fillChordSelects(); setTab('acordes');
}

/* ---------- ABA ACORDES ---------- */
const memo = {};
const voicingsOf = (rootPc, type) => memo[rootPc + ':' + type] || (memo[rootPc + ':' + type] = generateVoicings(rootPc, CHORD_TYPES[type].iv));
const bestVoicing = (rootPc, type) => type === '5' ? powerChords(rootPc)[0]
  : (voicingsOf(rootPc, type).find(v => v.bassIsRoot) || voicingsOf(rootPc, type)[0]);
// parte alta do braço em 3 pedaços
const REG_HIGH = [['5', 'Casas 13–16'], ['6', '17–19'], ['7', '20–24']];
// sem forma começando na parte escolhida: a que começa mais perto dela (para não pular para o início do braço)
function nearestInRegion(list, r) {
  const [lo, hi] = REGIONS[r] || [0, 24], d = v => Math.max(0, lo - v.minF, v.minF - hi);
  return list.length ? [...list].sort((a, b) => d(a) - d(b))[0] : null;
}
// forma do acorde dentro da parte do braço escolhida em Escalas (a mais fácil que cabe; senão a mais próxima)
// formas de um acorde invertido (C/E): só as que têm aquela nota no baixo, a mais fácil primeiro; null se não for invertido
function bassShapes(rootPc, type, bass) {
  if (bass == null || bass === rootPc) return null;
  const low = v => { const s = v.frets.findIndex(f => f >= 0); return s < 0 ? -1 : midiAt(s, v.frets[s]) % 12; };
  const l = generateVoicings(rootPc, CHORD_TYPES[type].iv).filter(v => low(v) === bass);
  return l.length ? l : null;
}
function scaleVoicing(rootPc, type, bass) {
  // acorde invertido (C/E): só as formas com aquela nota no baixo
  const inv = bassShapes(rootPc, type, bass);
  if (inv) {
    const reg = state.escreg ? REGIONS[state.escreg] : state.ereg && state.ereg !== 'all' ? state.ereg.split('-').map(Number) : null;
    if (!reg) return inv[0];
    const [lo, hi] = reg, dist = v => Math.max(0, lo - v.minF) + Math.max(0, v.maxF - hi);
    return [...inv].sort((a, b) => dist(a) - dist(b) || a.score - b.score)[0];
  }
  if (state.escreg) {
    const list = type === '5' ? powerChords(rootPc) : allPositions(rootPc, type, CHORD_TYPES[type].iv);
    const f = filterVoicings(list, { region: state.escreg, open: 'any', barre: 'any', bass: 'any', min: 0 });
    return f[0] || nearestInRegion(list, state.escreg) || bestVoicing(rootPc, type);
  }
  if (!state.ereg || state.ereg === 'all') return bestVoicing(rootPc, type);
  const [lo, hi] = state.ereg.split('-').map(Number);
  const list = type === '5' ? powerChords(rootPc) : allPositions(rootPc, type, CHORD_TYPES[type].iv);
  const fits = v => v.frets.every(f => f < 0 || (f === 0 ? lo === 0 : f >= lo && f <= hi));
  const dist = v => Math.max(0, lo - v.minF) + Math.max(0, v.maxF - hi);
  return list.find(fits) || [...list].sort((a, b) => dist(a) - dist(b))[0] || bestVoicing(rootPc, type);
}
const strumV = v => { if (v) strum(v.frets); };
const playBtn = (id, text) => `<button type="button" class="play" id="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg><span>${text}</span></button>`;
const SHOW_STEP = 40;
function renderAcordes() {
  const t = CHORD_TYPES[state.ctype], rootPc = state.croot;
  const all = voicingsOf(rootPc, state.ctype);
  const filtered = filterVoicings(all, state.cf), cKey = rootPc + ':' + state.ctype + ':' + JSON.stringify(state.cf);
  if (state.cKey !== cKey) { state.cKey = cKey; state.cLimit = SHOW_STEP; }
  const list = filtered.slice(0, state.cLimit);
  const pcs = t.iv.map(i => (rootPc + i) % 12);
  const cn = spelledChord(rootPc, t.iv, state.sharps, t.letters), names = nameMap(pcs, cn);
  const cg = hasCaged(state.ctype), caged = cg ? cagedShapes(rootPc, state.ctype) : [];

  $('chordRoots').innerHTML = Array.from({ length: 12 }, (_, i) =>
    `<button type="button" data-p="${i}" class="${i === rootPc ? 'on' : ''}">${dual(i)}</button>`).join('');
  document.querySelectorAll('#chordRoots button').forEach(b => b.onclick = () => { state.croot = +b.dataset.p; state.cvoice = null; renderAcordes(); });

  // compacto: nome, notas e ouvir numa linha; explicação curta; o número de formas vai no título da lista
  $('cCount').textContent = filtered.length ? `(${filtered.length})` : '';
  $('chordInfo').innerHTML =
    `<p><b class="big">${cn[0]}${t.suffix}</b> — ${ptOf(cn[0])} ${t.label.toLowerCase()} · notas <b>${cn.join(' - ')}</b> ${playBtn('playChord', 'Ouvir')}</p>` +
    `<p class="hint">${t.desc}</p>` +
    (filtered.length ? '' : '<p>Nenhuma forma com esses filtros. <button type="button" class="link" id="clearCf">Limpar os filtros</button></p>');
  if ($('clearCf')) $('clearCf').onclick = () => { clearChordFilters(); state.cvoice = null; renderAcordes(); };

  const card = (v, id, head, foot) =>
    `<button type="button" class="vc ${state.cvoice === id ? 'active' : ''}" data-id="${id}">${head}${chordSvg(v, rootPc, names)}<small>${foot}</small>` +
    (v.barre ? '<span class="tag">pestana</span>' : '') + (v.hasOpen ? '<span class="tag">cordas soltas</span>' : '') + '</button>';
  const where = v => v.minF > 0 ? 'Casa ' + v.minF : 'Posição aberta';

  const moreHtml = (filtered.length > list.length ? '<button type="button" class="link cMoreB">Ver mais formas</button> ' : '') +
    (state.cLimit > SHOW_STEP ? '<button type="button" class="link cLessB">Ver menos</button>' : '');
  $('cMore').innerHTML = $('cMoreTop').innerHTML = moreHtml;
  document.querySelectorAll('.cMoreB').forEach(b => b.onclick = () => { state.cLimit += SHOW_STEP; renderAcordes(); });
  document.querySelectorAll('.cLessB').forEach(b => b.onclick = () => { state.cLimit = SHOW_STEP; if (state.cvoice && +state.cvoice.slice(1) >= SHOW_STEP && state.cvoice[0] === 'v') state.cvoice = null; renderAcordes(); $('voicings').scrollTop = 0; $('voicings').scrollIntoView(); tabJump = true; });
  $('cagedWrap').hidden = $('cagedTxt').hidden = !cg; // explicação do CAGED fica no fim da tela
  $('caged').innerHTML = caged.map((v, i) => card(v, 'c' + i, `<b class="shape">Forma de ${v.shape}</b>`, where(v))).join('');
  $('voicings').innerHTML = list.map((v, i) =>
    card(v, 'v' + i, '', `${where(v)} · ${v.fingers} dedo${v.fingers === 1 ? '' : 's'}`)).join('');
  document.querySelectorAll('#caged .vc, #voicings .vc').forEach(c => c.onclick = () => {
    const id = c.dataset.id; state.cvoice = state.cvoice === id ? null : id;
    if (state.cvoice) strum((id[0] === 'c' ? caged : list)[+id.slice(1)].frets);
    renderAcordes();
  });

  const id = state.cvoice;
  const v = !id ? null : id[0] === 'c' ? caged[+id.slice(1)] : list[+id.slice(1)];
  $('playChord').onclick = () => { strumV(v || caged[0] || list[0] || bestVoicing(rootPc, state.ctype)); };
  $('board2wrap').hidden = false;
  drawBoard($('board2'), v ? (v.maxF > 12 ? 24 : 12) : state.frets2, { inScale: new Set(pcs), names, rootPc, all: false, exact: v ? v.frets : null });
}
function fillChordSelects() {
  // Guitarra, acordes com tensão: todos os tipos de 4 notas ou mais (e os suspensos/add9)
  if (!$('gext').options.length) CHORD_ORDER.filter(k => !['maior', 'menor', '5', 'dim', 'aug', 'sus2'].includes(k)).forEach(k => $('gext').add(new Option(CHORD_TYPES[k].suffix + ' — ' + CHORD_TYPES[k].label.replace(/ \(.*\)$/, ''), k)));
  $('gext').value = state.g.ext;
  if (!$('ctype').options.length) CHORD_ORDER.filter(k => k !== '5').forEach(k => $('ctype').add(new Option(CHORD_TYPES[k].label, k)));
  $('ctype').value = state.ctype;
}

/* ---------- geral ---------- */
function fillRoots() {
  const r = $('root'); r.innerHTML = '';
  for (let i = 0; i < 12; i++) r.add(new Option(dual(i), i));
  r.value = state.root; fillChordSelects(); refreshDropdowns();
}
function render() {
  try { renderTab(); $('tab-' + state.tab).querySelector('.err')?.remove(); } catch (err) {
    console.error(err);
    const sec = $('tab-' + state.tab);
    if (sec && !sec.querySelector('.err')) sec.insertAdjacentHTML('afterbegin', '<div class="box err">Algo deu errado. Recarregue a página.</div>');
  }
}
function renderTab() {
  queueMicrotask(refreshDropdowns);
  if (state.tab === 'escalas') renderEscalas();
  else if (state.tab === 'campos') renderCampos();
  else if (state.tab === 'arpejo') renderArpejo();
  else if (state.tab === 'acordes') renderAcordes();
  else if (state.tab === 'guitarra') renderGuitarra();
  else if (state.tab === 'progressoes') renderProgressoes();
  else if (state.tab === 'base') renderBase();
  else if (state.tab === 'musicas') renderMusicas();
}
const TAB_INFO = {
  escalas: ['Escalas', 'As notas de cada escala desenhadas no braço'],
  campos: ['Campo harmônico', 'Os acordes que combinam em cada escala', 'Campos'],
  arpejo: ['Arpejo', 'As notas do acorde tocadas uma de cada vez, no braço inteiro'],
  acordes: ['Acordes', 'Como montar qualquer acorde, com filtros e o sistema CAGED'],
  guitarra: ['Guitarra', 'Power chords, tríades e acordes de guitarrista nas 24 casas'],
  progressoes: ['Progressões', 'Sequências de acordes prontas ou montadas por você, em qualquer tom'],
  musicas: ['Músicas', 'Tablatura e partitura: músicas prontas, as suas e links da internet'],
  base: ['Base', 'Acompanhamento em ciclo para ouvir ou tocar junto, em qualquer tom'],
  aprender: ['Aprender', 'Guia do aplicativo e explicações simples de música'],
};
function setTab(t) {
  tabJump = true;
  stopProg(); stopScore(); // a base e a gravação continuam tocando em outra aba (a barra embaixo pausa, continua e fecha)
  document.body.classList.remove('sheet-open');
  if (!TAB_INFO[t]) t = 'escalas';
  // cada tela lembra até onde foi rolada: ao voltar, continua no mesmo lugar
  if (!state.scrolls || typeof state.scrolls !== 'object') state.scrolls = {};
  if (state.tabShown && state.tabShown !== t) state.scrolls[state.tabShown] = scrollY;
  state.tabShown = t;
  const [title, sub, short] = TAB_INFO[t];
  $('pageTitle').textContent = short && innerWidth <= 760 ? short : title; $('pageSub').textContent = sub;
  document.title = `${title} · Braço e Escalas`;
  try { history.replaceState(null, '', '#' + t); } catch {}
  state.tab = t;
  // cada tela (Escalas, Campos, Arpejo) guarda a sua própria nota: mudar numa não mexe nas outras
  if (state.roots[t] != null && state.roots[t] !== state.root) { state.root = state.roots[t]; $('root').value = state.root; refreshDropdowns(); }
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  Object.keys(TAB_INFO).forEach(x => $('tab-' + x).hidden = x !== t);
  $('root').closest('.bar').hidden = !['escalas', 'campos', 'arpejo'].includes(t);
  render(); nowBar();
  const y = +state.scrolls[t] || 0;
  window.scrollTo(0, y);
  requestAnimationFrame(() => { if (state.tab === t && Math.abs(scrollY - y) > 2) window.scrollTo(0, y); }); // depois que a tela termina de montar
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
$('root').onchange = e => {
  state.root = +e.target.value;
  if (state.roots[state.tab] != null) state.roots[state.tab] = state.root;
  if (state.tab === 'arpejo') state.akey = null; else if (state.tab === 'campos') state.fsel = null; else state.sel = null;
  render();
};
$('sharps').onchange = e => { state.sharps = e.target.checked; fillRoots(); render(); };
$('all').onchange = e => { state.all = e.target.checked; render(); };
$('hide').onchange = e => { state.hide = e.target.value === '1'; state.revealed.clear(); render(); };
$('ctype').onchange = e => { state.ctype = e.target.value; state.cvoice = null; render(); };
[['gkind', 'kind'], ['gtri', 'tri'], ['gset', 'set'], ['gext', 'ext'], ['glabels', 'labels']].forEach(([id, k]) =>
  $(id).onchange = e => { state.g[k] = e.target.value; state.g.pos = null; state.g.limit = 0; render(); });
[['pmode', 'mode'], ['plabels', 'labels']].forEach(([id, k]) =>
  $(id).onchange = e => { state.p[k] = e.target.value; if (k === 'mode' && state.p.src === 'ready') { state.p.idx = 0; state.p.step = 0; } state.p.pos = null; render(); });
[['region', 'region'], ['copen', 'open'], ['cbarre', 'barre'], ['cbass', 'bass'], ['cmin', 'min']].forEach(([id, k]) =>
  $(id).onchange = e => { state.cf[k] = k === 'min' ? +e.target.value : e.target.value; state.cvoice = null; render(); });

// som ligado / desligado
const applySound = () => {
  const on = soundOn();
  $('soundBtn').classList.toggle('muted', !on);
  $('soundBtn').setAttribute('aria-label', on ? 'Desligar o som' : 'Ligar o som');
  $('soundBtn').title = on ? 'Som ligado (toque para desligar)' : 'Som desligado (toque para ligar)';
};
$('soundBtn').onclick = () => { setSound(!soundOn()); stopProg(); stopBase(); applySound(); if (soundOn()) playNote(57); };
applySound();

// tema claro / escuro
const applyTheme = th => {
  document.documentElement.dataset.theme = th;
  document.querySelector('meta[name=theme-color]').content = th === 'light' ? '#ffffff' : '#14213d';
  $('themeBtn').setAttribute('aria-label', th === 'light' ? 'Mudar para tema escuro' : 'Mudar para tema claro');
  try { localStorage.setItem('theme', th); } catch {}
};
$('themeBtn').onclick = () => applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

// tamanho da letra
let fs = 1;
try { fs = +localStorage.getItem('fs') || 1; } catch {}
const applyFs = () => { document.documentElement.style.setProperty('--fs', fs); try { localStorage.setItem('fs', fs); } catch {} };
$('fplus').onclick = () => { fs = Math.min(1.6, +(fs + 0.15).toFixed(2)); applyFs(); };
$('fminus').onclick = () => { fs = Math.max(0.85, +(fs - 0.15).toFixed(2)); applyFs(); };
applyFs();


const observe = (fn, target) => window.ResizeObserver ? new ResizeObserver(fn).observe(target) : (addEventListener('resize', fn), setTimeout(fn));

// filtros curtos viram botões (tudo do mesmo tamanho, sem lista abrindo no meio da tela)
function segmentize(id) {
  const sel = $(id); sel.classList.add('segd');
  const box = document.createElement('div'); box.className = 'seg'; sel.after(box);
  [...sel.options].forEach(o => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = o.text; b.dataset.v = o.value;
    b.onclick = () => { sel.value = o.value; sel.dispatchEvent(new Event('change')); sync(); };
    box.appendChild(b);
  });
  const sync = () => box.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === sel.value));
  sync();
}
// escolhas de cada tela guardadas neste aparelho: trocar de tela, fechar ou recarregar e voltar tudo como estava
const SAVE_KEY = 'braco-estado';
const SAVE_TOP = ['tab', 'scrolls', 'hide', 'root', 'roots', 'schordKey', 'scale', 'sharps', 'ereg', 'eonce', 'escreg', 'schord', 'sel', 'fsel', 'fshape', 'cvoice', 'croot', 'ctype', 'fkind', 'freg', 'atype', 'areg', 'aonce', 'aspeed', 'akey', 'sv', 'sspeed', 'sloop'];
const SAVE_SUB = { cf: null, g: ['pos', 'limit'], p: ['playing', 'ed', 'pos'], b: ['playing', 'pausada', 'player', 'link', 'msg', 'fonte', 'mudo', 'played', 'curKey', 'nome'], m: ['ed', 'msg', 'draft', 'from', 'delArm', 'clearArm', 'dropArm', 'q'] };
const sameType = (a, b) => a === null || a === undefined || typeof a === typeof b;
function saveState() {
  try {
    if (state.tabShown) (state.scrolls = state.scrolls || {})[state.tabShown] = scrollY;
    const o = {};
    SAVE_TOP.forEach(k => { if (state[k] !== undefined) o[k] = state[k]; });
    for (const [k, skip] of Object.entries(SAVE_SUB)) {
      if (!state[k]) continue;
      o[k] = {}; for (const [kk, v] of Object.entries(state[k])) if (!(skip || []).includes(kk) && typeof v !== 'function') o[k][kk] = v;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(o));
  } catch {}
}
function loadState() {
  let o; try { o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { o = null; }
  if (!o || typeof o !== 'object') return;
  SAVE_TOP.forEach(k => { if (k in o && sameType(state[k], o[k])) state[k] = o[k]; });
  for (const [k, skip] of Object.entries(SAVE_SUB)) {
    if (!o[k] || typeof o[k] !== 'object' || !state[k]) continue;
    for (const [kk, v] of Object.entries(o[k])) if (!(skip || []).includes(kk) && sameType(state[k][kk], v)) state[k][kk] = v;
  }
  if (!SCALES[state.scale]) state.scale = 'Maior';
  if (!(state.root >= 0 && state.root < 12)) state.root = 5;
  if (!state.roots || typeof state.roots !== 'object') state.roots = {};
  for (const k of ['escalas', 'campos', 'arpejo']) if (!(state.roots[k] >= 0 && state.roots[k] < 12)) state.roots[k] = state.root;
  if (state.m && state.m.sel && !(state.m.sel.src === 'mine' || SONGS.some(x => x.id === state.m.sel.id))) state.m.sel = { src: 'ready', id: SONGS[0].id };
  $('sharps').checked = state.sharps;
  const setV = (id, v) => { const e = $(id); if (e && v != null && [...e.options].some(x => x.value === String(v))) e.value = String(v); };
  setV('hide', state.hide ? '1' : '0'); setV('ereg', state.ereg); setV('eonce', state.eonce); setV('areg', state.areg); setV('aonce', state.aonce); setV('aspeed', state.aspeed);
  setV('region', state.cf.region); setV('copen', state.cf.open); setV('cbarre', state.cf.barre); setV('cbass', state.cf.bass); setV('cmin', state.cf.min);
  setV('gkind', state.g.kind); setV('gtri', state.g.tri); setV('gset', state.g.set); setV('glabels', state.g.labels);
  setV('pmode', state.p.mode); setV('plabels', state.p.labels);
}
state.roots = { escalas: state.root, campos: state.root, arpejo: state.root };
loadState();
let saveTimer = null;
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveState, 300); };
document.addEventListener('click', saveSoon, true);
document.addEventListener('change', saveSoon, true);
addEventListener('pagehide', saveState);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveState(); });
['areg', 'aonce', 'aspeed', 'hide', 'ereg', 'eonce', 'region', 'copen', 'cbarre', 'cbass', 'cmin', 'gkind', 'gtri', 'gset', 'glabels', 'pmode', 'plabels'].forEach(segmentize);

// listas longas: menu próprio no lugar da lista nativa do navegador
const dropdowns = [];
function dropdown(id, cols = 1) {
  const sel = $(id); sel.classList.add('segd');
  const box = document.createElement('div'); box.className = 'dd';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dd-btn';
  btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
  const menu = document.createElement('div'); menu.className = 'dd-menu'; menu.hidden = true; menu.setAttribute('role', 'listbox');
  menu.style.setProperty('--cols', cols);
  box.append(btn, menu); sel.after(box);
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  const open = () => {
    dropdowns.forEach(d => d.close());
    refresh(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true');
    menu.querySelector('.on')?.focus();
  };
  const refresh = () => {
    const cur = sel.options[sel.selectedIndex];
    btn.innerHTML = `<span>${cur ? cur.text : ''}</span>`;
    menu.innerHTML = '';
    [...sel.options].forEach(o => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = o.text;
      b.setAttribute('role', 'option');
      if (o.value === sel.value) { b.className = 'on'; b.setAttribute('aria-selected', 'true'); }
      b.onclick = () => { sel.value = o.value; close(); sel.dispatchEvent(new Event('change')); refresh(); btn.focus(); };
      menu.appendChild(b);
    });
  };
  btn.onclick = e => { e.stopPropagation(); menu.hidden ? open() : close(); };
  menu.onclick = e => e.stopPropagation();
  menu.onkeydown = e => {
    const items = [...menu.querySelectorAll('button')], i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { close(); btn.focus(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); items[Math.min(i + 1, items.length - 1)]?.focus(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); items[Math.max(i - 1, 0)]?.focus(); }
  };
  dropdowns.push({ close, refresh }); refresh();
}
function refreshDropdowns() { dropdowns.forEach(d => d.refresh()); }
document.addEventListener('click', () => dropdowns.forEach(d => d.close()));
document.addEventListener('keydown', e => { if (e.key === 'Escape') dropdowns.forEach(d => d.close()); });
// a lista de escalas é preenchida na primeira renderização
if (!$('scale').options.length) Object.keys(SCALES).forEach(n => $('scale').add(new Option(n, n)));
$('ereg').onchange = e => { state.ereg = e.target.value; render(); };
$('eonce').onchange = e => { state.eonce = e.target.value; render(); };
$('scale').onchange = e => { state.scale = e.target.value; state.sel = null; render(); };
fillChordSelects();
if (!$('atype').options.length) CHORD_ORDER.filter(k => k !== '5').forEach(k => $('atype').add(new Option(CHORD_TYPES[k].label, k)));
[['atype', 'atype'], ['areg', 'areg'], ['aonce', 'aonce'], ['aspeed', 'aspeed']].forEach(([id, k]) => $(id).onchange = e => { state[k] = e.target.value; render(); });
dropdown('root', 3); dropdown('atype'); dropdown('scale'); dropdown('ctype'); dropdown('gext');

observe(() => document.documentElement.style.setProperty('--head-h', $('head').offsetHeight + 'px'), $('head'));
window.addEventListener('scroll', () => $('head').classList.toggle('stuck', scrollY > 4), { passive: true });

// mantém a tela parada: redesenhar não pode fazer a página pular
const keepScroll = fn => { const y = scrollY; fn(); if (Math.abs(scrollY - y) > 1) scrollTo(0, y); };
document.addEventListener('click', e => {
  tabJump = false;
  if (e.target.closest && e.target.closest('#tabs')) return;
  const y = scrollY;
  requestAnimationFrame(() => { if (!tabJump && Math.abs(scrollY - y) > 1) scrollTo(0, y); });
}, true);
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t && t !== state.tab) setTab(t); });

// guia: ícones das telas e botões "Abrir a tela"
const TOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/></svg>';
document.querySelectorAll('.gi').forEach(s => {
  const src = s.dataset.icon === 'tuner' ? $('tunerBtn').querySelector('svg') : document.querySelector(`#tabs [data-tab="${s.dataset.icon}"] svg`);
  s.innerHTML = src ? src.outerHTML : TOP_ICON;
});
document.querySelectorAll('.go-tab').forEach(b => b.onclick = () => setTab(b.dataset.go));

// pesquisa no Aprender (sem diferença de acento e maiúscula)
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function searchLearn(q) {
  const words = norm(q).split(/\s+/).filter(w => w.length > 1);
  const items = [...document.querySelectorAll('#tab-aprender details')];
  let n = 0;
  items.forEach(d => {
    if (!d.dataset.open0) d.dataset.open0 = d.open ? '1' : '0';
    const hit = !words.length || words.every(w => norm(d.textContent).includes(w));
    d.hidden = !hit;
    if (words.length) { d.open = hit; if (hit) n++; } else d.open = d.dataset.open0 === '1';
  });
  document.querySelectorAll('#tab-aprender h2.sec, #tab-aprender > .box:not(.search)').forEach(e => e.hidden = !!words.length);
  $('learnClear').hidden = !q;
  $('learnCount').hidden = !words.length;
  $('learnCount').textContent = n ? `${n} assunto${n > 1 ? 's' : ''} encontrado${n > 1 ? 's' : ''} sobre "${q.trim()}".`
    : `Nada encontrado sobre "${q.trim()}". Tente outra palavra, como "acorde", "escala" ou "som".`;
}
$('learnSearch').oninput = e => searchLearn(e.target.value);
$('learnClear').onclick = () => { $('learnSearch').value = ''; searchLearn(''); $('learnSearch').focus(); };

// popup de ajuda
const dlg = $('helpDlg');
const openHelp = () => { $('helpInput').value = ''; dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', ''); setTimeout(() => $('helpInput').focus(), 50); };
const closeHelp = () => (dlg.close ? dlg.close() : dlg.removeAttribute('open'));
$('helpBtn').onclick = openHelp;
$('helpClose').onclick = closeHelp;
dlg.addEventListener('click', e => { if (e.target === dlg) closeHelp(); }); // tocar fora fecha
$('helpForm').onsubmit = e => {
  e.preventDefault();
  const q = $('helpInput').value;
  closeHelp(); setTab('aprender');
  $('learnSearch').value = q; searchLearn(q);
};
$('helpGuide').onclick = () => { closeHelp(); setTab('aprender'); $('learnSearch').value = ''; searchLearn(''); };
// na primeira vez, o popup aparece sozinho para mostrar que a ajuda existe
try { if (!localStorage.getItem('helpSeen')) { localStorage.setItem('helpSeen', '1'); setTimeout(openHelp, 600); } } catch {}

// afinador
const tdlg = $('tunerDlg');
const tn = { target: -1, hist: [], last: 0, idle: null };
const MIC_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function tnShow(note, status, key, c) {
  $('tnNote').innerHTML = note;
  $('tnStatus').textContent = status;
  tdlg.dataset.state = key || '';
  const n = $('tnNeedle');
  n.hidden = c == null;
  if (c != null) n.style.left = 50 + Math.max(-50, Math.min(50, c)) + '%';
}
function tnIdle() {
  if (!micOn()) tnShow('—', 'Ligue o microfone e toque uma corda solta. Sem microfone, use os botões das cordas para afinar de ouvido.');
  else tnShow('—', tn.target < 0 ? 'Ouvindo… toque uma corda solta, sem apertar casa.' : `Ouvindo… toque a ${TSTR[tn.target].n}ª corda solta.`);
}
function tnMicBtn() {
  $('micBtn').innerHTML = MIC_ON + (micOn() ? ' Desligar o microfone' : ' Ligar o microfone');
  $('micBtn').classList.toggle('stop', micOn());
}
function tnFrame(r) {
  if (!r) {
    if (tn.last && Date.now() - tn.last > 1500) { tn.last = 0; tn.hist = []; tnIdle(); }
    return;
  }
  tn.last = Date.now();
  tn.hist.push(r.freq); if (tn.hist.length > 5) tn.hist.shift();
  const f = [...tn.hist].sort((a, b) => a - b)[tn.hist.length >> 1]; // mediana: ignora leituras soltas
  const i = tn.target < 0 ? nearestString(f).i : tn.target;
  const c = centsToString(f, i), st = tuneStatus(c), s = TSTR[i];
  tnShow(`<b>${s.n}ª corda</b> — ${s.name} (${s.letter})`, st.text, st.key, st.key === 'far' ? null : c);
}
async function tnToggleMic() {
  if (tn.asking) return; // já está pedindo o microfone
  if (micOn()) { stopMic(); tnMicBtn(); tnIdle(); return; }
  tn.asking = true;
  tnShow('—', 'Pedindo o microfone… se aparecer uma pergunta do navegador, toque em Permitir.');
  try {
    await startMic(tnFrame, () => { tnMicBtn(); tnShow('—', 'O microfone foi desligado pelo aparelho. Toque em Ligar o microfone de novo.', 'err'); });
    tn.asking = false;
    if (!tdlg.open) { stopMic(); return; } // fechou o afinador enquanto pedia permissão
    tnMicBtn(); tnIdle();
  }
  catch (e) {
    tn.asking = false;
    tnMicBtn();
    const msg = e && e.name === 'NotAllowedError'
      ? 'O navegador não deixou usar o microfone. Clique no cadeado ao lado do endereço do site e permita o microfone, ou afine de ouvido com os botões das cordas.'
      : e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError')
        ? 'Não encontrei microfone neste aparelho. Afine de ouvido: toque no botão da corda, ouça o som e iguale no violão.'
        : 'Não foi possível usar o microfone aqui. Afine de ouvido com os botões das cordas.';
    tnShow('—', msg, 'err');
  }
}
function tnStrings() {
  const box = $('tnStrings'); box.innerHTML = '';
  [{ i: -1, label: 'Automático' }, ...TSTR.map((s, i) => ({ i, label: `<b>${s.n}ª</b> ${s.name} (${s.letter})` }))].forEach(o => {
    const b = document.createElement('button');
    b.type = 'button'; b.innerHTML = o.label; b.className = o.i === tn.target ? 'on' : '';
    b.setAttribute('aria-pressed', o.i === tn.target);
    b.onclick = () => {
      tn.target = o.i; tn.hist = []; tnStrings();
      if (o.i >= 0) playNote(TSTR[o.i].midi, 0, 0.6, true); // som de referência toca mesmo com o som desligado
      if (!tn.last) tnIdle();
    };
    box.appendChild(b);
  });
}
const openTuner = () => { tnMicBtn(); tnStrings(); tnIdle(); tdlg.showModal ? tdlg.showModal() : tdlg.setAttribute('open', ''); };
const closeTuner = () => (tdlg.close ? tdlg.close() : tdlg.removeAttribute('open'));
tdlg.addEventListener('close', () => { stopMic(); tn.last = 0; tn.hist = []; }); // fechar desliga o microfone
tdlg.addEventListener('click', e => { if (e.target === tdlg) closeTuner(); });
$('tunerBtn').onclick = openTuner;
$('tunerClose').onclick = closeTuner;
$('micBtn').onclick = tnToggleMic;
document.querySelectorAll('[data-open-tuner]').forEach(b => b.onclick = openTuner);

const CHORD_LEGEND = '<b>Como ler os desenhos:</b> as linhas em pé são as cordas (a mais grossa à esquerda) e as deitadas são as casas. <span class="lg"><i class="lx">×</i> não tocar a corda</span> <span class="lg"><i class="lo"></i> tocar a corda solta</span> <span class="lg"><i class="ld or"></i> nota principal</span> <span class="lg"><i class="ld bl"></i> outras notas</span> <span class="lg"><i class="lb"></i> pestana</span> <span class="lg"><i class="ln">5ª</i> casa onde o desenho começa</span> <span class="lg">Toque num desenho para ouvir e ver no braço.</span>';
document.querySelectorAll('[data-chord-legend]').forEach(el => { el.innerHTML = CHORD_LEGEND; });

fillRoots();
setTab(location.hash.slice(1) || state.tab || 'escalas');
carregarConta();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

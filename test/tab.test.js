import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteToMidi, placeNote, parseSong, upDown, chordEvent, eventFrets, totalBeats, scoreSvg, midiOf, transposeEv, validTab, parseTab, noteLabel, countLabel } from '../tab.js';
import { SONGS, CATS } from '../songs.js';

test('nota escrita -> midi', () => {
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(noteToMidi('G#4'), 68);
  assert.equal(noteToMidi('Bb3'), 58);
});

test('violão soa uma oitava abaixo: Mi escrito na 1ª linha (E4) = 4ª corda casa 2', () => {
  assert.deepEqual(placeNote(noteToMidi('E4') - 12), [2, 2]);
  assert.deepEqual(placeNote(noteToMidi('C4') - 12), [1, 3]);
  assert.deepEqual(placeNote(noteToMidi('E5') - 12), [5, 0]);
});

test('todas as músicas prontas cabem no violão', () => {
  for (const s of SONGS) {
    const ev = s.tab ? parseTab(s.tab) : parseSong(s.notes);
    assert.ok(ev.length >= 4, s.name);
    assert.ok(CATS.some(([c]) => c === s.cat), s.name + ': categoria');
    for (const e of ev) for (const [st, f] of e.n) assert.ok(st >= 0 && st <= 5 && f >= 0 && f <= 19, s.name);
    // a pauta mostra a mesma nota escrita (oitava acima do som)
    if (!s.tab) {
      const first = s.notes.split(' ').map(t => t.split(':')[0]).find(t => t !== 'r');
      assert.equal(midiOf(ev.find(e => e.n.length).n[0]) + 12, noteToMidi(first), s.name);
    }
    assert.ok(totalBeats(ev) > 0);
  }
});

test('escala/arpejo: sobe e desce; acorde vira coluna e volta para as casas', () => {
  const ev = upDown([[1, 3], [2, 2], [2, 0]]);
  assert.deepEqual(ev.map(e => e.n[0]), [[1, 3], [2, 0], [2, 2], [2, 0], [1, 3]]);
  assert.equal(ev[ev.length - 1].d, 1);
  const c = chordEvent([-1, 3, 2, 0, 1, 0]);
  assert.deepEqual(eventFrets(c), [-1, 3, 2, 0, 1, 0]);
});

test('desenho: um grupo por evento, com tablatura e partitura', () => {
  const ev = parseSong(SONGS[0].notes), svg = scoreSvg(ev);
  assert.equal((svg.match(/<g data-i=/g) || []).length, ev.length);
  assert.ok(svg.includes('class="tn"') && svg.includes('class="nh'));
  assert.ok(!scoreSvg(ev, { staff: false }).includes('class="nh'));
});

test('mudar o tom: mesma corda quando dá; nota que sai do violão devolve null', () => {
  const ev = [{ n: [[5, 0]], d: 1 }, { n: [[2, 2], [3, 1]], d: 2 }];
  assert.deepEqual(transposeEv(ev, 2), [{ n: [[5, 2]], d: 1 }, { n: [[2, 4], [3, 3]], d: 2 }]);
  const down = transposeEv(ev, -1); // 1ª corda solta desce: vai para a 2ª corda casa 4
  assert.deepEqual(down[0].n.map(midiOf), [63]);
  assert.deepEqual(down[1].n.map(midiOf), [51, 55]);
  assert.equal(transposeEv([{ n: [[0, 0]], d: 1 }], -1), null); // abaixo do Mi grave
  assert.deepEqual(transposeEv(transposeEv(ev, 12), -12).map(e => e.n.map(midiOf)), ev.map(e => e.n.map(midiOf)));
});

test('validTab aceita música boa e recusa lixo', () => {
  assert.ok(validTab({ id: 't1', name: 'X', ev: [{ n: [[0, 3]], d: 1 }, { n: [], d: 0.5 }] }));
  assert.ok(!validTab({ id: 't1', name: 'X', ev: [{ n: [[6, 3]], d: 1 }] }));
  assert.ok(!validTab({ id: 't1', name: 'X', ev: [{ n: [[0, 3]], d: 0 }] }));
  assert.ok(!validTab({ name: 'X', ev: [] }));
  assert.ok(!validTab(null));
  assert.ok(validTab({ id: 't1', name: 'X', ev: [{ n: [[0, 3]], d: 4, label: 'G' }] }));
  assert.ok(!validTab({ id: 't1', name: 'X', ev: [{ n: [[0, 3]], d: 4, label: { x: 1 } }] }));
});

test('tablatura escrita como o violonista fala: corda 6 = Mi grave', () => {
  const ev = parseTab('6.3 1.0:2 r:0.5 6.3+5.2+4.0:4@G');
  assert.deepEqual(ev[0], { n: [[0, 3]], d: 1 });
  assert.deepEqual(ev[1], { n: [[5, 0]], d: 2 });
  assert.deepEqual(ev[2], { n: [], d: 0.5 });
  assert.deepEqual(ev[3], { n: [[0, 3], [1, 2], [2, 0]], d: 4, label: 'G' });
  assert.throws(() => parseTab('7.3'));
});

test('nome das notas (como na partitura) e contagem dos tempos', () => {
  const sharp = pc => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][pc];
  assert.equal(noteLabel([1, 3], sharp), 'C');
  assert.equal(noteLabel([1, 3], sharp, 'doremi'), 'Dó');
  assert.equal(noteLabel([0, 2], sharp, 'doremi'), 'Fá♯');
  assert.deepEqual([0, 0.5, 1, 1.5, 3, 4, 4.25].map(b => countLabel(b, 4)), ['1', 'e', '2', 'e', '4', '1', '']);
  const svg = scoreSvg([{ n: [[1, 3]], d: 1 }, { n: [[1, 5]], d: 1 }], { names: 'doremi', count: true, strings: true, pickup: 1 });
  assert.match(svg, />Dó</); assert.match(svg, />Ré</);
  assert.match(svg, /class="ct one">1</); // anacruse de 1 tempo: a 2ª nota cai no 1 do compasso
});

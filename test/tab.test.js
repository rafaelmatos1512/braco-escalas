import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteToMidi, placeNote, parseSong, upDown, chordEvent, eventFrets, totalBeats, scoreSvg, midiOf } from '../tab.js';
import { SONGS } from '../songs.js';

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
    const ev = parseSong(s.notes);
    assert.ok(ev.length > 10, s.name);
    for (const e of ev) for (const [st, f] of e.n) assert.ok(st >= 0 && st <= 5 && f >= 0 && f <= 19, s.name);
    // a pauta mostra a mesma nota escrita (oitava acima do som)
    const first = s.notes.split(' ')[0].split(':')[0];
    assert.equal(midiOf(ev[0].n[0]) + 12, noteToMidi(first), s.name);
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

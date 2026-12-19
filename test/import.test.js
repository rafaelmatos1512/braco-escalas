import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMidi, notesToEvents, pitchFrames, framesToNotes } from '../import.js';
import { midiOf } from '../tab.js';

// monta um MIDI pequeno: tempo 100, compasso 3/4, Dó-Mi-Sol (semínimas) e um acorde, mais bateria (canal 10) que deve sumir
function midi() {
  const vlq = n => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
  const ev = [];
  const add = (dt, ...bytes) => ev.push(...vlq(dt), ...bytes);
  add(0, 0xff, 0x51, 3, ...[0x09, 0x27, 0xc0]); // 600000 us = 100 bpm
  add(0, 0xff, 0x58, 4, 3, 2, 24, 8);
  add(0, 0xff, 0x03, 4, ...'Voz '.split('').map(c => c.charCodeAt(0)));
  for (const n of [60, 64, 67]) { add(0, 0x90, n, 90); add(480, 0x80, n, 0); }
  add(0, 0x99, 36, 100); add(0, 0x90, 48, 80); add(0, 0x90, 52, 80); add(960, 0x80, 48, 0); add(0, 0x80, 52, 0); add(0, 0x89, 36, 0);
  add(0, 0xff, 0x2f, 0);
  const trk = [0x4d, 0x54, 0x72, 0x6b, 0, 0, (ev.length >> 8) & 255, ev.length & 255, ...ev];
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, ...trk]);
}

test('MIDI: lê andamento, compasso, nome da trilha e notas (sem a bateria)', () => {
  const m = parseMidi(midi());
  assert.equal(m.bpm, 100); assert.equal(m.beats, 3); assert.equal(m.ppq, 480);
  assert.equal(m.tracks.length, 1); assert.equal(m.tracks[0].name, 'Voz');
  assert.deepEqual(m.tracks[0].notes.map(n => n.pitch), [60, 64, 67, 48, 52]);
  assert.throws(() => parseMidi(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])));
});

test('MIDI vira tablatura: melodia uma nota por vez; com acordes, notas juntas em cordas diferentes', () => {
  const m = parseMidi(midi());
  const mel = notesToEvents(m.tracks[0].notes, m.ppq, { melody: true }).ev;
  assert.deepEqual(mel.map(e => e.n.map(midiOf)), [[60], [64], [67], [52]]);
  assert.deepEqual(mel.map(e => e.d), [1, 1, 1, 2]);
  const all = notesToEvents(m.tracks[0].notes, m.ppq, { melody: false }).ev;
  assert.deepEqual(all[3].n.map(midiOf).sort(), [48, 52]);
  assert.equal(new Set(all[3].n.map(([s]) => s)).size, 2);
  // nota aguda demais desce de oitava para caber
  const hi = notesToEvents([{ t: 0, dur: 480, pitch: 100 }], 480).ev;
  assert.ok(midiOf(hi[0].n[0]) <= 84 && midiOf(hi[0].n[0]) % 12 === 100 % 12);
  // pausa no meio
  const gap = notesToEvents([{ t: 0, dur: 480, pitch: 60 }, { t: 960, dur: 480, pitch: 62 }], 480).ev;
  assert.deepEqual(gap.map(e => e.n.length), [1, 0, 1]);
});

test('áudio: acha a melodia de um som gerado (Lá 220 e depois Dó 262)', () => {
  const sr = 11025, sec = 0.5, s = new Float32Array(sr * sec * 2);
  for (let i = 0; i < s.length; i++) { const f = i < sr * sec ? 220 : 261.63; s[i] = 0.5 * Math.sin(2 * Math.PI * f * i / sr) + 0.2 * Math.sin(4 * Math.PI * f * i / sr); }
  const notes = framesToNotes(pitchFrames(s, sr), 256 / sr);
  assert.deepEqual(notes.map(n => n.pitch), [57, 60]);
  assert.ok(Math.abs(notes[0].dur - 0.5) < 0.1);
  const ev = notesToEvents(notes, 60 / 120).ev; // 120 bpm: meio segundo = 1 tempo
  assert.equal(ev[0].d, 1); assert.ok(ev[1].d >= 0.75);
});

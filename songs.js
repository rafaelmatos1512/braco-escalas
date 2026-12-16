// Músicas prontas: melodias de domínio público (clássicas e tradicionais), escritas como na partitura
// (nota:duração em tempos; r = pausa). A tablatura é calculada pelo app (tab.js: parseSong).
export const SONGS = [
  { id: 'ode', name: 'Ode à Alegria', by: 'Beethoven', bpm: 100, beats: 4,
    notes: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 ' +
           'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2' },
  { id: 'brilha', name: 'Brilha, brilha, estrelinha', by: 'Tradicional', bpm: 100, beats: 4,
    notes: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 ' +
           'G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 ' +
           'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
  { id: 'sino', name: 'Bate o sino (Jingle Bells)', by: 'J. Pierpont', bpm: 120, beats: 4,
    notes: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 ' +
           'F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2 ' +
           'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 ' +
           'F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 G4 G4 F4 D4 C4:4' },
  { id: 'noite', name: 'Noite Feliz', by: 'F. Gruber', bpm: 90, beats: 3,
    notes: 'G4:1.5 A4:0.5 G4 E4:3 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 ' +
           'A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 ' +
           'D5:2 D5 F5:1.5 D5:0.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:0.5 D4 C4:3' },
  { id: 'green', name: 'Greensleeves', by: 'Tradicional inglesa', bpm: 100, beats: 3,
    notes: 'A4 C5:2 D5 E5:1.5 F5:0.5 E5 D5:2 B4 G4:1.5 A4:0.5 B4 C5:2 A4 A4:1.5 G#4:0.5 A4 B4:2 G#4 E4:2 ' +
           'A4 C5:2 D5 E5:1.5 F5:0.5 E5 D5:2 B4 G4:1.5 A4:0.5 B4 C5:1.5 B4:0.5 A4 G#4:1.5 F#4:0.5 G#4 A4:3' },
  { id: 'elisa', name: 'Para Elisa (começo)', by: 'Beethoven', bpm: 70, beats: 3,
    notes: 'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 ' +
           'E4:0.5 G#4:0.5 B4:0.5 C5:1.5 E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 ' +
           'C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 C5:0.5 B4:0.5 A4:3' },
  { id: 'parabens', name: 'Parabéns (só a melodia)', by: 'M. e P. Hill', bpm: 100, beats: 3,
    notes: 'G4:0.75 G4:0.25 A4 G4 C5 B4:2 G4:0.75 G4:0.25 A4 G4 D5 C5:2 ' +
           'G4:0.75 G4:0.25 G5 E5 C5 B4 A4:2 F5:0.75 F5:0.25 E5 C5 D5 C5:3' },
];

// sites para procurar cifras, tablaturas e partituras (abrem fora do app)
export const SEARCH_SITES = [
  { name: 'Cifra Club', hint: 'cifras e tablaturas em português', url: q => 'https://www.cifraclub.com.br/?q=' + encodeURIComponent(q) },
  { name: 'Songsterr', hint: 'tablaturas que tocam junto', url: q => 'https://www.songsterr.com/?pattern=' + encodeURIComponent(q) },
  { name: 'Ultimate Guitar', hint: 'a maior coleção de tablaturas', url: q => 'https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(q) },
  { name: 'MuseScore', hint: 'partituras', url: q => 'https://musescore.com/sheetmusic?text=' + encodeURIComponent(q) },
  { name: 'IMSLP', hint: 'partituras clássicas grátis', url: q => 'https://imslp.org/index.php?search=' + encodeURIComponent(q) },
];

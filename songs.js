// Músicas prontas: melodias de domínio público (clássicas e tradicionais), escritas como na partitura
// (nota:duração em tempos; r = pausa). A tablatura é calculada pelo app (tab.js: parseSong).
// Exercícios vêm já em tablatura (campo tab, "corda.casa:duração", tab.js: parseTab).
// cat: 'pop' = populares e infantis, 'cla' = clássicas, 'exe' = exercícios de violão. pickup = tempos antes do 1º compasso.
export const CATS = [['pop', 'Populares e infantis'], ['cla', 'Clássicas'], ['exe', 'Exercícios de violão']];

// exercício da aranha: casas 1-2-3-4 em cada corda, subindo da 6ª à 1ª e voltando
const aranha = () => {
  const up = [6, 5, 4, 3, 2, 1].map(c => [1, 2, 3, 4].map(f => `${c}.${f}:0.5`).join(' ')).join(' ');
  const down = [1, 2, 3, 4, 5, 6].map(c => [4, 3, 2, 1].map(f => `${c}.${f}:0.5`).join(' ')).join(' ');
  return up + ' ' + down;
};
// levada de blues em Mi: quinta e sexta alternando, 12 compassos
const blues = () => {
  const bar = (c, f) => `${c}.0+${c - 1}.${f}:0.5`;
  const one = (c, f) => [bar(c, f), bar(c, f), bar(c, f + 2), bar(c, f + 2), bar(c, f), bar(c, f), bar(c, f + 2), bar(c, f + 2)].join(' ');
  const E = one(6, 2), A = one(5, 2), B = ['5.2+4.4:0.5', '5.2+4.4:0.5', '5.2+4.6:0.5', '5.2+4.6:0.5', '5.2+4.4:0.5', '5.2+4.4:0.5', '5.2+4.6:0.5', '5.2+4.6:0.5'].join(' ');
  return [E, E, E, E, A, A, E, E, B, A, E, B].join(' ') + ' 6.0+5.2+4.2:4@E';
};
// dedilhado p-i-m-a-m-i (baixo e três cordas), um compasso de 3 tempos por acorde
const dedilhado = () => {
  const d = (b, g, bb, e) => [b, g, bb, e, bb, g].map(x => x + ':0.5').join(' ');
  const C = d('5.3', '3.0', '2.1', '1.0'), Am = d('5.0', '3.2', '2.1', '1.0'), F = d('4.3', '3.2', '2.1', '1.1'), G = d('6.3', '3.0', '2.0', '1.3');
  return [C, Am, F, G, C, Am, F, G].join(' ') + ' 5.3+4.2+3.0+2.1+1.0:3@C';
};
const pentaAm = '6.5 6.8 5.5 5.7 4.5 4.7 3.5 3.7 2.5 2.8 1.5 1.8 1.5 2.8 2.5 3.7 3.5 4.7 4.5 5.7 5.5 6.8 6.5:2';
const doMaior = '5.3 4.0 4.2 4.3 3.0 3.2 2.0 2.1 2.0 3.2 3.0 4.3 4.2 4.0 5.3:2';
const trocaGCD = ['6.3+5.2+4.0+3.0+2.0+1.3:4@G', '5.3+4.2+3.0+2.1+1.0:4@C', '4.0+3.2+2.3+1.2:4@D', '6.3+5.2+4.0+3.0+2.0+1.3:4@G'].join(' ');
const trocaAmEm = ['5.0+4.2+3.2+2.1+1.0:4@Am', '6.0+5.2+4.2+3.0+2.0+1.0:4@Em', '4.0+3.2+2.3+1.1:4@Dm', '6.0+5.2+4.2+3.1+2.0+1.0:4@E', '5.0+4.2+3.2+2.1+1.0:4@Am'].join(' ');

export const SONGS = [
  { id: 'ode', cat: 'cla', name: 'Ode à Alegria', by: 'Beethoven', bpm: 100, beats: 4,
    notes: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 ' +
           'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2' },
  { id: 'brilha', cat: 'pop', name: 'Brilha, brilha, estrelinha', by: 'Tradicional', bpm: 100, beats: 4,
    notes: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 ' +
           'G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 ' +
           'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
  { id: 'sino', cat: 'pop', name: 'Bate o sino (Jingle Bells)', by: 'J. Pierpont', bpm: 120, beats: 4,
    notes: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 ' +
           'F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2 ' +
           'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 ' +
           'F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 G4 G4 F4 D4 C4:4' },
  { id: 'noite', cat: 'pop', name: 'Noite Feliz', by: 'F. Gruber', bpm: 90, beats: 3,
    notes: 'G4:1.5 A4:0.5 G4 E4:3 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 ' +
           'A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3 ' +
           'D5:2 D5 F5:1.5 D5:0.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:0.5 D4 C4:3' },
  { id: 'green', cat: 'pop', name: 'Greensleeves', by: 'Tradicional inglesa', bpm: 100, beats: 3, pickup: 1,
    notes: 'A4 C5:2 D5 E5:1.5 F5:0.5 E5 D5:2 B4 G4:1.5 A4:0.5 B4 C5:2 A4 A4:1.5 G#4:0.5 A4 B4:2 G#4 E4:2 ' +
           'A4 C5:2 D5 E5:1.5 F5:0.5 E5 D5:2 B4 G4:1.5 A4:0.5 B4 C5:1.5 B4:0.5 A4 G#4:1.5 F#4:0.5 G#4 A4:3' },
  { id: 'elisa', cat: 'cla', name: 'Para Elisa (começo)', by: 'Beethoven', bpm: 70, beats: 3,
    notes: 'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 ' +
           'E4:0.5 G#4:0.5 B4:0.5 C5:1.5 E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 ' +
           'C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 C5:0.5 B4:0.5 A4:3' },
  { id: 'parabens', cat: 'pop', name: 'Parabéns (só a melodia)', by: 'M. e P. Hill', bpm: 100, beats: 3, pickup: 1,
    notes: 'G4:0.75 G4:0.25 A4 G4 C5 B4:2 G4:0.75 G4:0.25 A4 G4 D5 C5:2 ' +
           'G4:0.75 G4:0.25 G5 E5 C5 B4 A4:2 F5:0.75 F5:0.25 E5 C5 D5 C5:3' },

  { id: 'lobato', cat: 'pop', name: 'Seu Lobato tinha um sítio', by: 'Tradicional', bpm: 110, beats: 4,
    notes: 'G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:3 D4 G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:4' },
  { id: 'jacques', cat: 'pop', name: 'Frère Jacques', by: 'Tradicional francesa', bpm: 100, beats: 4,
    notes: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 ' +
           'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2' },
  { id: 'mary', cat: 'pop', name: 'Mary tinha um carneirinho', by: 'Tradicional americana', bpm: 110, beats: 4,
    notes: 'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4' },
  { id: 'ponte', cat: 'pop', name: 'A ponte de Londres', by: 'Tradicional inglesa', bpm: 110, beats: 4,
    notes: 'G4:1.5 A4:0.5 G4 F4 E4 F4 G4:2 D4 E4 F4:2 E4 F4 G4:2 G4:1.5 A4:0.5 G4 F4 E4 F4 G4:2 D4:2 G4 E4 C4:4' },
  { id: 'rema', cat: 'pop', name: 'Rema, rema (Row your boat)', by: 'Tradicional', bpm: 100, beats: 3,
    notes: 'C4:1.5 C4:1.5 C4 D4:0.5 E4:1.5 E4 D4:0.5 E4 F4:0.5 G4:3 ' +
           'C5:0.5 C5:0.5 C5:0.5 G4:0.5 G4:0.5 G4:0.5 E4:0.5 E4:0.5 E4:0.5 C4:0.5 C4:0.5 C4:0.5 G4 F4:0.5 E4 D4:0.5 C4:3' },
  { id: 'saints', cat: 'pop', name: 'When the Saints Go Marching In', by: 'Tradicional americana', bpm: 120, beats: 4, pickup: 3,
    notes: 'C4 E4 F4 G4:4 r C4 E4 F4 G4:4 r C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4 ' +
           'r E4 E4 D4 C4:3 C4 E4:2 G4:2 G4 F4:3 r C4 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4' },
  { id: 'susanna', cat: 'pop', name: 'Oh! Susanna', by: 'Stephen Foster', bpm: 100, beats: 4, pickup: 1,
    notes: 'C4:0.5 D4:0.5 E4:0.5 G4:0.5 G4:0.75 A4:0.25 G4:0.5 E4:0.5 C4:0.75 D4:0.25 E4:0.5 E4:0.5 D4:0.5 C4:0.5 D4:1 C4:0.5 D4:0.5 ' +
           'E4:0.5 G4:0.5 G4:0.75 A4:0.25 G4:0.5 E4:0.5 C4:0.75 D4:0.25 E4:0.5 E4:0.5 D4:0.5 D4:0.5 C4:2 ' +
           'F4 F4 A4:1.5 A4:0.5 G4 G4 E4 C4 D4:3 C4:0.5 D4:0.5 ' +
           'E4:0.5 G4:0.5 G4:0.75 A4:0.25 G4:0.5 E4:0.5 C4:0.75 D4:0.25 E4:0.5 E4:0.5 D4:0.5 D4:0.5 C4:2' },
  { id: 'amazing', cat: 'pop', name: 'Amazing Grace', by: 'Tradicional (J. Newton)', bpm: 80, beats: 3, pickup: 1,
    notes: 'D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:2 E4 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 D5:3 ' +
           'D5:2 B4 D5:1.5 B4:0.5 G4 B4:2 A4 G4:2 E4 D4:2 D4 G4:2 B4:0.5 G4:0.5 B4:2 A4 G4:3' },
  { id: 'auld', cat: 'pop', name: 'Auld Lang Syne (Valsa da despedida)', by: 'Tradicional escocesa', bpm: 90, beats: 4, pickup: 1,
    notes: 'C4 F4:1.5 F4:0.5 F4 A4 G4:1.5 F4:0.5 G4 A4 F4:1.5 F4:0.5 A4 C5 D5:3 ' +
           'D5 C5:1.5 A4:0.5 A4 F4 G4:1.5 F4:0.5 G4 A4 F4:1.5 D4:0.5 D4 C4 F4:3' },
  { id: 'aura', cat: 'pop', name: 'Aura Lee', by: 'G. R. Poulton (1861)', bpm: 80, beats: 4,
    notes: 'D4 G4 F#4 G4 A4 E4 A4:2 G4 F#4 E4 F#4 G4:4 D4 G4 F#4 G4 A4 E4 A4:2 G4 F#4 E4 F#4 G4:4 ' +
           'B4 B4 B4 B4 B4:2 B4:2 B4 A4 G4 A4 B4:4 B4 B4 C5 B4 A4 E4 A4:2 G4 F#4 B4 A4 G4:4' },
  { id: 'minueto', cat: 'cla', name: 'Minueto em Sol', by: 'C. Petzold (atribuído a Bach)', bpm: 100, beats: 3,
    notes: 'D5 G4:0.5 A4:0.5 B4:0.5 C5:0.5 D5 G4 G4 E5 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 G5 G4 G4 ' +
           'C5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4 C5:0.5 B4:0.5 A4:0.5 G4:0.5 F#4 G4:0.5 A4:0.5 B4:0.5 G4:0.5 A4:3 ' +
           'D5 G4:0.5 A4:0.5 B4:0.5 C5:0.5 D5 G4 G4 E5 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 G5 G4 G4 ' +
           'C5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4 B4:0.5 A4:0.5 G4:0.5 F#4:0.5 G4:3' },
  { id: 'canon', cat: 'cla', name: 'Cânone em Ré (começo)', by: 'J. Pachelbel', bpm: 70, beats: 4,
    notes: 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2 ' +
           'D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4 F#4:4' },
  { id: 'primavera', cat: 'cla', name: 'A Primavera (começo)', by: 'A. Vivaldi', bpm: 100, beats: 4, pickup: 1,
    notes: 'E4 G#4 G#4 G#4 F#4:0.5 E4:0.5 B4:3 B4:0.5 A4:0.5 G#4 G#4 G#4 F#4:0.5 E4:0.5 B4:3 B4:0.5 A4:0.5 ' +
           'G#4 A4:0.5 B4:0.5 A4 G#4 F#4:3' },
  { id: 'turca', cat: 'cla', name: 'Marcha Turca (começo)', by: 'W. A. Mozart', bpm: 90, beats: 2, pickup: 1,
    notes: 'B4:0.25 A4:0.25 G#4:0.25 A4:0.25 C5:1 D5:0.25 C5:0.25 B4:0.25 C5:0.25 E5:1 F5:0.25 E5:0.25 D#5:0.25 E5:0.25 ' +
           'B5:0.25 A5:0.25 G#5:0.25 A5:0.25 B5:0.25 A5:0.25 G#5:0.25 A5:0.25 C6:2' },
  { id: 'gymno', cat: 'cla', name: 'Gymnopédie nº 1 (começo)', by: 'E. Satie', bpm: 66, beats: 3,
    notes: 'r F#5 A5 G5 F#5 C#5 B4 C#5 D5 A4:3 F#4:3 F#4:3 r F#5 A5 G5 F#5 C#5 B4 C#5 D5 A4:3 F#4:6' },
  { id: 'aranha', cat: 'exe', name: 'Aranha: casas 1-2-3-4', by: 'Aquecimento dos dedos, uma casa por dedo', bpm: 70, beats: 4, tab: aranha() },
  { id: 'domaior', cat: 'exe', name: 'Escala de Dó maior (1ª posição)', by: 'Subindo e descendo, com cordas soltas', bpm: 70, beats: 4, tab: doMaior },
  { id: 'pentaam', cat: 'exe', name: 'Pentatônica de Lá menor (casa 5)', by: 'O desenho mais usado para solar', bpm: 70, beats: 4, tab: pentaAm },
  { id: 'gcd', cat: 'exe', name: 'Troca de acordes: G, C e D', by: 'Um acorde por compasso', bpm: 70, beats: 4, tab: trocaGCD },
  { id: 'amem', cat: 'exe', name: 'Troca de acordes: Am, Em, Dm e E', by: 'Acordes menores, um por compasso', bpm: 70, beats: 4, tab: trocaAmEm },
  { id: 'dedilhado', cat: 'exe', name: 'Dedilhado: C, Am, F e G', by: 'Baixo e três cordas (p-i-m-a-m-i)', bpm: 80, beats: 3, tab: dedilhado() },
  { id: 'blues', cat: 'exe', name: 'Blues em Mi (12 compassos)', by: 'Levada de blues com quinta e sexta', bpm: 100, beats: 4, tab: blues() },
];

// sites para procurar cifras, tablaturas e partituras (abrem fora do app)
export const SEARCH_SITES = [
  { name: 'Cifra Club', hint: 'cifras e tablaturas em português', url: q => 'https://www.cifraclub.com.br/?q=' + encodeURIComponent(q) },
  { name: 'Songsterr', hint: 'tablaturas que tocam junto', url: q => 'https://www.songsterr.com/?pattern=' + encodeURIComponent(q) },
  { name: 'Ultimate Guitar', hint: 'a maior coleção de tablaturas', url: q => 'https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(q) },
  { name: 'MuseScore', hint: 'partituras', url: q => 'https://musescore.com/sheetmusic?text=' + encodeURIComponent(q) },
  { name: 'IMSLP', hint: 'partituras clássicas grátis', url: q => 'https://imslp.org/index.php?search=' + encodeURIComponent(q) },
];

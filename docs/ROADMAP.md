# Roadmap

## Feito (v0.1)
- Braço 12/24 casas, responsivo (linhas empilhadas no celular).
- 29 escalas (com os modos Dórico, Frígio, Lídio, Mixolídio e Lócrio, e as 16 das folhas do usuário: cromática, bebop, pentatônicas m6/7/voodoo/diminutas, diminuta, dominante diminuta, tom inteiro, menor cigana, hirajoshi…) com explicação e receita de tons/semitons.
- Campo harmônico das 5 escalas de 7 notas (validado contra o app "Escalas e Campo Harmônico").
- Acordes: 31 tipos (32 com o power chord), gerador automático, filtros, CAGED (maior e menor).
- Aba Aprender, ajuste de tamanho de letra, nomes duplos (C# / Db).
- Grafia correta por escala e por acorde (F maior com Bb).
- Aba Guitarra: power chords, tríades por grupo de cordas (com inversões) e acordes com tensão (7, m7, maj7, 9, 7#9, add9, sus4, 6/9, m7b5) espalhados nas 24 casas.
- Aba Progressões: 25 progressões em tom maior e 14 em menor, 11 estilos, com busca e filtro de estilo, em qualquer tom, com cada acorde no braço inteiro; opção de ver intervalos (1, 3, 5, b7) no braço.
- Partes do braço: Escalas em 6 pedaços (0–4 … 20–24) com acordes na mesma parte (Tocar tudo em); em Escalas, Campos, Progressões e Acordes a parte alta vai em 13–16, 17–19 e 20–24; acorde sem forma no trecho usa a mais perto dele.
- Aba Arpejo: notas do acorde no braço (1 ou 2 oitavas, parte do braço), ouvir subindo e descendo em 3 velocidades, arpejos do campo maior.
- Tablatura e partitura (tab.js): em Escalas, Arpejo e Progressões; aba Músicas com 7 melodias de domínio público, editor de tablatura (tocar nas casas do braço), tocar com a nota acesa, busca em sites (Cifra Club, Songsterr…) e links guardados. Editor com Voltar (pergunta se há mudança sem guardar), rascunho automático, nota marcada (apagar, mudar duração, inserir no meio), desfazer por passo, ponto e semicolcheia, mudar o tom (½ tom e oitava), repetir sem parar, tocar a partir de uma nota, imprimir, cópia em arquivo (.json). Minhas músicas e links ficam no navegador e no servidor (`/api/musicas`). 29 músicas prontas em 3 grupos (populares, clássicas, exercícios em tablatura com `parseTab`); opções do desenho: nome das notas (C D E / Dó Ré Mi), contagem, número das cordas, tamanho, metrônomo, contar antes, 4 velocidades, anacruse (`pickup`), nome do acorde em Progressões. Abrir arquivo de música (import.js): MIDI vira tablatura (melodia ou com acordes, escolhendo a trilha); áudio tira só a melodia, monofônico, até 3 min — polifonia de áudio fica de fora.

- Som (síntese de corda no navegador), tema claro/escuro, cabeçalho fixo com título da aba, barra de abas embaixo no celular.

## Próximos passos
- [ ] Revisar com o usuário as formas CAGED de G e de C menor (variam por escola).
- [ ] Posições/desenhos da pentatônica (5 boxes) no braço.
- [ ] Acordes com 7ª no campo harmônico.
- [ ] Outras afinações (Drop D, meio tom abaixo) e modo canhoto.
- [ ] Testar em Safari iOS e Android reais.
- [x] Afinador (microfone + afinar de ouvido), no botão do diapasão no topo.
- [ ] Cavaquinho, viola caipira, ukulele e baixo.
- [ ] Metrônomo.

## Ideia para depois: aba Cursos
O avô tem muitos cursos (Hotmart, Moises e outros). Ideia: aba "Cursos" com os links organizados e pesquisa junto com o Aprender.
Hotmart e Moises não têm API aberta para listar as aulas que um aluno comprou; o caminho realista é uma lista de links cadastrada à mão (nome, assunto, link), pesquisável. Atualização automática só se alguma plataforma oferecer exportação/API.

## Feedback do usuário (avô)
- Começar o braço em F, mostrar sustenidos e bemóis.
- Referência visual: app "Escalas e Campo Harmônico" (cartões com notas e graus).
- Quer acordes no braço todo, todas as notas, CAGED, e muita explicação.
- Filtros uniformes; em tela grande, lista de escalas à direita, em tela menor embaixo.

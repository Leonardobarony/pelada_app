// Testes da lógica pura (parser e sorteio) que fica em <script id="logica"> no index.html.
// Rodar: node tests/run.js
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const m = /<script id="logica">([\s\S]*?)<\/script>/.exec(html);
if (!m) throw new Error('Bloco <script id="logica"> não encontrado no index.html');
const ctx = vm.createContext({});
vm.runInContext(m[1], ctx);
const L = ctx.Logica;

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log('ok   ' + nome); }
  catch (e) { falhas++; console.log('FALHA ' + nome + '\n      ' + e.message.split('\n').join('\n      ')); }
}
// Arrays vindos do contexto vm têm outro protótipo: normaliza antes de comparar.
const js = x => JSON.parse(JSON.stringify(x));

// Gerador aleatório com semente, para os testes serem reproduzíveis.
const rngSemente = L.rngSemente;

const EXEMPLO = `Bom dia a todos!

Lista de presença da pelada Domingo 08:00⚽️🍻

1 André
2 Ismar
3 Nono
4 Gabigol
5 madureira
6 Junio
7  Rhaysson
8  Eder
9 🥅 Marcelo
10 🥅 Joanito
11 Wesley
12  Arthur
13  Duda
14-Mbbape⚡️🐢🇫🇷
15 Marcos irmão
16
17
18
19
20
21
22
23

*Lista da carne de todo domingo*

Nilson
Barony
André
1 Fulano da carne
`;

teste('parser: exemplo do PRD §4.2.1', () => {
  const r = L.parseLista(EXEMPLO);
  assert.deepEqual(js(r.goleiros.map(g => g.nome)), ['Marcelo', 'Joanito']);
  assert.deepEqual(js(r.linha.map(j => j.nome)), [
    'André', 'Ismar', 'Nono', 'Gabigol', 'Madureira', 'Junio', 'Rhaysson', 'Eder',
    'Wesley', 'Arthur', 'Duda', 'Mbbape', 'Marcos irmão',
  ]);
  assert.equal(r.avisos.length, 0);
});

teste('parser: separadores, 🥅 depois do nome, outros emojis e repetidos', () => {
  const r = L.parseLista('1. João\n2) Zé 🔥\n3 – Pedro ✅\n4- Carlos 🥅\n5 Nônô 🍖\n6 joão\n7 1️⃣ Beto');
  assert.deepEqual(js(r.goleiros.map(g => g.nome)), ['Carlos']);
  assert.deepEqual(js(r.linha.map(j => j.nome)), ['João', 'Zé', 'Pedro', 'Nônô', '1 Beto']);
  assert.deepEqual(js(r.avisos), ['João aparece 2x']);
});

teste('parser: ignora horários e números fora do padrão', () => {
  const r = L.parseLista('08:00 começa\n2026 é o ano\n1 Ana');
  assert.deepEqual(js(r.linha.map(j => j.nome)), ['Ana']);
});

teste('normalização e reconhecimento por nome e apelido', () => {
  const elenco = [
    { id: 'a', nome: 'Éder', apelidos: [], ativo: true },
    { id: 'b', nome: 'Kylian', apelidos: ['Mbbape', 'Mbappé'], ativo: true },
    { id: 'c', nome: 'Velho', apelidos: [], ativo: false },
  ];
  const idx = L.indexarElenco(elenco);
  assert.equal(idx.get(L.normalizar('eder')).id, 'a');
  assert.equal(idx.get(L.normalizar('MBAPPE')).id, 'b');
  assert.equal(idx.get(L.normalizar('Mbbape⚡️🐢🇫🇷')).id, 'b');
  assert.equal(idx.get(L.normalizar('velho')), undefined, 'inativo não é reconhecido');
});

teste('elenco: índice separado para inativos', () => {
  const elenco = [
    { id: 'a', nome: 'Joanito', apelidos: ['Jojo'], ativo: false },
    { id: 'b', nome: 'Ismar', apelidos: [], ativo: true },
  ];
  const ativos = L.indexarElenco(elenco);
  const inativos = L.indexarElenco(elenco, { inativos: true });
  assert.equal(ativos.has('joanito'), false);
  assert.equal(inativos.get('jojo').id, 'a');
  assert.equal(inativos.has('ismar'), false);
});

teste('repetidos: duas grafias do mesmo cadastrado entram uma vez só', () => {
  const idx = L.indexarElenco([{ id: 'k', nome: 'Mbappé', apelidos: ['Mbbape'], ativo: true }]);
  const itens = [{ uid: 1, nome: 'Mbappe' }, { uid: 2, nome: 'Ana' }, { uid: 3, nome: 'Mbbape' }, { uid: 4, nome: 'ana' }];
  const r = L.separarRepetidos(itens, i => L.chaveJogador(i.nome, idx));
  assert.deepEqual(js(r.unicos.map(i => i.uid)), [1, 2]);
  assert.deepEqual(js(r.repetidos.map(x => [x.item.uid, x.de.uid])), [[3, 1], [4, 2]]);
});

teste('repetidos: fica a grafia marcada como presente, na posição da primeira', () => {
  const idx = L.indexarElenco([{ id: 'k', nome: 'Mbappé', apelidos: ['Mbbape'], ativo: true }]);
  const itens = [{ uid: 1, nome: 'Mbappe', presente: false }, { uid: 2, nome: 'Ana' }, { uid: 3, nome: 'Mbbape', presente: true }];
  const r = L.separarRepetidos(itens, i => L.chaveJogador(i.nome, idx));
  assert.deepEqual(js(r.unicos.map(i => i.uid)), [3, 2]);
  assert.deepEqual(js(r.repetidos.map(x => [x.item.uid, x.de.uid])), [[1, 3]]);
});

teste('prioridade: null segue o mensalista; true/false é escolha manual', () => {
  const mensalista = { mensalista: true }, comum = { mensalista: false };
  assert.equal(L.prioridadeEfetiva({ presente: false, prioridade: true }, mensalista), false, 'ausente nunca tem prioridade');
  assert.equal(L.prioridadeEfetiva({ presente: true, prioridade: null }, mensalista), true);
  assert.equal(L.prioridadeEfetiva({ presente: true }, mensalista), true, 'campo ausente = null');
  assert.equal(L.prioridadeEfetiva({ presente: true, prioridade: null }, comum), false);
  assert.equal(L.prioridadeEfetiva({ presente: true, prioridade: null }, null), false, 'avulso começa sem prioridade');
  assert.equal(L.prioridadeEfetiva({ presente: true, prioridade: false }, mensalista), false, 'desmarcada à mão');
  assert.equal(L.prioridadeEfetiva({ presente: true, prioridade: true }, null), true, 'marcada à mão');
});

teste('assinatura do sorteio muda com presença, prioridade e estrelas', () => {
  const j = { nome: 'Éder', estrelas: 4, mensalista: false };
  const de = i => (i.nome === 'eder' ? j : null);
  const itens = [{ nome: 'eder', presente: true }, { nome: 'Ana', presente: false }];
  const base = L.assinaturaSorteio(itens, de);
  assert.equal(L.assinaturaSorteio(js(itens), de), base, 'mesmo estado, mesma assinatura');
  assert.notEqual(L.assinaturaSorteio([itens[0], { nome: 'Ana', presente: true }], de), base);
  assert.notEqual(L.assinaturaSorteio(itens, i => (i.nome === 'eder' ? { ...j, estrelas: 5 } : null)), base);
});

teste('repetidos: nomes diferentes sem cadastro continuam separados', () => {
  const r = L.separarRepetidos([{ nome: 'Ana' }, { nome: 'Bia' }], i => L.chaveJogador(i.nome, new Map()));
  assert.equal(r.unicos.length, 2);
  assert.equal(r.repetidos.length, 0);
});

function jogadores(spec) {
  // spec: [[quantidade, { presente, prioridade, estrelas? }], ...]
  const out = [];
  let k = 0;
  for (const [q, o] of spec) for (let i = 0; i < q; i++) {
    k++;
    out.push({ nome: `J${k}`, estrelas: o.estrelas ?? ((k % 5) + 1), presente: o.presente, prioridade: o.prioridade, faixa: o.faixa });
  }
  return out;
}

teste('sorteio: caso de teste do PRD (13 presentes)', () => {
  const r = L.sortear(jogadores([[13, { presente: true, prioridade: false }]]), { rng: rngSemente(1), tentativas: 500 });
  assert.deepEqual(js(r.times.map(t => t.jogadores.length)), [4, 4, 4, 1]);
  assert.deepEqual(js(r.times.map(t => t.faltam)), [0, 0, 0, 3]);
  assert.deepEqual(js(r.times.map(t => t.emQuadra)), [true, true, false, false]);
});

teste('sorteio: menos de 8 presentes não sorteia', () => {
  const r = L.sortear(jogadores([[6, { presente: true, prioridade: true }], [5, { presente: false }]]));
  assert.equal(r.faltam, 2);
  assert.equal(r.times, undefined);
});

teste('sorteio: exemplo de prioridade do PRD (12 mensalistas, 3 não, 2 atrasados)', () => {
  for (let semente = 1; semente <= 20; semente++) {
    const lista = jogadores([
      [12, { presente: true, prioridade: true, faixa: 1 }],
      [3, { presente: true, prioridade: false, faixa: 2 }],
      [2, { presente: false, prioridade: true, faixa: 3 }], // mensalista atrasado perde a prioridade
    ]);
    const r = L.sortear(lista, { rng: rngSemente(semente), tentativas: 300 });
    const faixas = r.times.map(t => t.jogadores.map(j => j.faixa).sort().join(''));
    assert.deepEqual(js(faixas), ['1111', '1111', '1111', '2223', '3'], `semente ${semente}`);
  }
});

teste('sorteio: prioridade nunca é quebrada pelo equilíbrio (fila em ordem de faixa)', () => {
  for (let semente = 1; semente <= 30; semente++) {
    const lista = jogadores([
      [5, { presente: true, prioridade: true, faixa: 1, estrelas: 5 }],
      [9, { presente: true, prioridade: false, faixa: 2 }],
      [6, { presente: false, prioridade: false, faixa: 3, estrelas: 1 }],
    ]);
    const r = L.sortear(lista, { rng: rngSemente(semente), tentativas: 300 });
    const quadra = r.times.slice(0, 2).flatMap(t => t.jogadores.map(j => j.faixa));
    assert.equal(quadra.filter(f => f === 1).length, 5, 'todos os mensalistas presentes entram em quadra');
    assert.ok(!quadra.includes(3), 'atrasado não entra em quadra');
    const fora = r.times.slice(2).flatMap(t => t.jogadores.map(j => j.faixa));
    assert.deepEqual(js(fora), js([...fora].sort()), 'times de fora seguem a ordem das faixas');
  }
});

teste('sorteio: equilíbrio em quadra (8 presentes com estrelas conhecidas)', () => {
  const estrelas = [5, 5, 4, 4, 3, 3, 1, 1]; // total 26 → 13 x 13 é possível
  const lista = estrelas.map((e, i) => ({ nome: 'J' + i, estrelas: e, presente: true, prioridade: false }));
  const r = L.sortear(lista, { rng: rngSemente(7), tentativas: 2000 });
  assert.equal(r.times[0].soma, r.times[1].soma);
  // desempate: os dois 5 estrelas não caem juntos
  for (const t of r.times) assert.ok(t.jogadores.filter(j => j.estrelas === 5).length === 1);
});

teste('texto para o WhatsApp', () => {
  const t = L.textoWhatsApp({
    data: '2026-12-01T11:00:00',
    goleiros: ['Marcelo', 'Joanito'],
    times: [
      { numero: 1, emQuadra: true, faltam: 0, jogadores: [{ nome: 'A' }, { nome: 'B' }, { nome: 'C' }, { nome: 'D' }] },
      { numero: 2, emQuadra: true, faltam: 0, jogadores: [{ nome: 'E' }, { nome: 'F' }, { nome: 'G' }, { nome: 'H' }] },
      { numero: 3, emQuadra: false, faltam: 3, jogadores: [{ nome: 'I' }] },
    ],
  });
  assert.equal(t, [
    '⚽ PELADA — 01/12',
    '',
    '🥅 Goleiros: Marcelo, Joanito',
    '',
    '🟢 EM QUADRA',
    'Time 1: A, B, C, D',
    'Time 2: E, F, G, H',
    '',
    '⏳ PRÓXIMOS',
    'Time 3 (1 jogador): I + 3 do time que perder',
  ].join('\n'));
  assert.ok(L.textoWhatsApp({ data: '2026-12-01T11:00:00', goleiros: [], times: [] }, 'https://x/ao-vivo.html?p=abc')
    .endsWith('\n\n📲 Ao vivo: https://x/ao-vivo.html?p=abc'));
});

// ---------- Partidas (PRD §4.7) ----------
const AGORA = '2026-12-06T11:00:00';
// 13 de linha como no PRD: T1, T2, T3 completos e T4 com 1. Estrelas por nome: A1=1 ... (variadas).
function peladaDe13() {
  const time = (n, ...ns) => ({ numero: n, jogadores: ns.map(x => ({ nome: x, estrelas: Number(x.slice(1)) })) });
  return L.iniciarPelada([
    time(1, 'a3', 'b3', 'c3', 'd3'), time(2, 'e5', 'f1', 'g3', 'h3'),
    time(3, 'i4', 'j2', 'k3', 'l3'), time(4, 'm3'),
  ], AGORA);
}
const nomesDo = (p, n) => js(p.times.find(t => t.numero === n).jogadores.map(j => j.nome));
function jogar(p, vencedor, perdedor, opcoes = {}) {
  const P = p.times.find(t => t.numero === perdedor);
  const ficaram = opcoes.ficaram || P.jogadores.map(j => j.nome);
  const prop = L.proporFimDePartida(p, { vencedor, perdedor, empate: !!opcoes.empate, ficaram, rng: opcoes.rng || rngSemente(1) });
  return L.aplicarFimDePartida(p, prop, AGORA);
}

teste('partidas: sequência do PRD com 13 de linha (3 partidas, 1 empate)', () => {
  let p = peladaDe13();
  assert.deepEqual(js(p.quadra), [1, 2]);
  assert.deepEqual(js(p.fila), [3, 4]);
  // Partida 1: T1 vence. 3 do T2 completam o T4, 1 sobra e vira o T5.
  p = jogar(p, 1, 2);
  assert.deepEqual(js(p.quadra), [1, 3]);
  assert.deepEqual(js(p.fila), [4, 5]);
  assert.equal(nomesDo(p, 4).length, 4);
  assert.equal(nomesDo(p, 5).length, 1);
  assert.equal(p.vitorias[1], 1);
  assert.equal(p.sobras[nomesDo(p, 5)[0]], 1);
  // Partida 2: T3 vence. 3 do T1 completam o T5, 1 sobra e vira o T6.
  p = jogar(p, 3, 1);
  assert.deepEqual(js(p.quadra), [4, 3]);
  assert.deepEqual(js(p.fila), [5, 6]);
  assert.equal(p.vitorias[1], undefined, 'quem perde zera as vitórias seguidas');
  assert.equal(p.vitorias[3], 1);
  // Partida 3: empate, o sorteio tira o T4. 3 do T4 completam o T6, 1 vira o T7.
  const perdedor = L.sortearPerdedor(3, 4, () => 0.9);
  assert.equal(perdedor, 4);
  p = jogar(p, 3, perdedor, { empate: true });
  assert.deepEqual(js(p.quadra), [5, 3]);
  assert.deepEqual(js(p.fila), [6, 7]);
  assert.equal(p.vitorias[3], 2, 'P1: quem ganha fica, sem limite');
  assert.equal(p.partidas.length, 3);
  assert.equal(p.partidas[2].empate, true);
  // Ninguém some nem duplica.
  const todos = js(L.nomesNaPelada(p)).sort();
  assert.deepEqual(todos, ['a3', 'b3', 'c3', 'd3', 'e5', 'f1', 'g3', 'h3', 'i4', 'j2', 'k3', 'l3', 'm3']);
});

teste('partidas: P5 rodízio (quem sobrou menos completa primeiro) e P4 equilíbrio', () => {
  const r = L.escolherCompletar(
    [{ nome: 'x', estrelas: 5 }, { nome: 'y', estrelas: 1 }, { nome: 'z', estrelas: 3 }, { nome: 'w', estrelas: 3 }],
    3, [{ nome: 'm', estrelas: 3 }], 12, { x: 2 }, rngSemente(3));
  assert.deepEqual(js(r.sobram.map(j => j.nome)), ['x'], 'x já sobrou 2 vezes: os outros completam');
  // Sem histórico de sobras, vale o equilíbrio. Base 3 + 3 de {5,1,3,4}: somas 12, 13, 15 e 11.
  const r2 = L.escolherCompletar(
    [{ nome: 'x', estrelas: 5 }, { nome: 'y', estrelas: 1 }, { nome: 'z', estrelas: 3 }, { nome: 'w', estrelas: 4 }],
    3, [{ nome: 'm', estrelas: 3 }], 11, {}, rngSemente(3));
  assert.deepEqual(js(r2.completam.map(j => j.nome)).sort(), ['w', 'y', 'z'], '3+1+3+4 = 11 é exatamente o alvo');
});

teste('partidas: P8 sem time incompleto o perdedor vai inteiro para o fim', () => {
  const time = (n, ...ns) => ({ numero: n, jogadores: ns.map(x => ({ nome: x, estrelas: 3 })) });
  let p = L.iniciarPelada([time(1, 'a', 'b', 'c', 'd'), time(2, 'e', 'f', 'g', 'h'), time(3, 'i', 'j', 'k', 'l')], AGORA);
  p = jogar(p, 2, 1);
  assert.deepEqual(js(p.quadra), [3, 2]);
  assert.deepEqual(js(p.fila), [1]);
  assert.deepEqual(nomesDo(p, 1), ['a', 'b', 'c', 'd']);
  assert.deepEqual(js(p.sobras), {});
});

teste('partidas: quem foi embora sai, chegada e desfazer', () => {
  let p = peladaDe13();
  // Do T2 só ficam 2: completam o T4 (que fica com 3) e ninguém sobra.
  p = jogar(p, 1, 2, { ficaram: ['e5', 'f1'] });
  assert.deepEqual(js(p.fila), [4]);
  assert.equal(nomesDo(p, 4).length, 3);
  assert.ok(!L.nomesNaPelada(p).includes('g3'));
  // Chegou alguém: completa o T4.
  p = L.chegouNaPelada(p, { nome: 'Novo', estrelas: 3 });
  assert.equal(nomesDo(p, 4).length, 4);
  // Outro chega: abre o T5 no fim da fila.
  p = L.chegouNaPelada(p, { nome: 'Outro', estrelas: 3 });
  assert.deepEqual(js(p.fila), [4, 5]);
  // Desfazer volta uma ação por vez.
  p = L.desfazerPelada(p);
  assert.deepEqual(js(p.fila), [4]);
  p = L.desfazerPelada(p);
  p = L.desfazerPelada(p);
  assert.deepEqual(js(p.quadra), [1, 2]);
  assert.deepEqual(js(p.fila), [3, 4]);
  assert.equal(p.partidas.length, 0);
  assert.equal(p.desfazer.length, 0);
});

teste('partidas: time incompleto em quadra recebe quem chega', () => {
  const time = (n, k) => ({ numero: n, jogadores: Array.from({ length: k }, (_, i) => ({ nome: `t${n}j${i}`, estrelas: 3 })) });
  let p = L.iniciarPelada([time(1, 4), time(2, 4), time(3, 1)], AGORA);
  // Do T2 só 2 continuam: completam o T3 até 3/4, ninguém sobra, e o T3 entra em quadra incompleto.
  p = jogar(p, 1, 2, { ficaram: ['t2j0', 't2j1'] });
  assert.deepEqual(js(p.quadra), [1, 3]);
  assert.equal(nomesDo(p, 3).length, 3);
  p = L.chegouNaPelada(p, { nome: 'Novo', estrelas: 3 });
  assert.equal(nomesDo(p, 3).length, 4, 'quem chega completa o time que está em quadra');
  assert.deepEqual(js(p.fila), []);
});

teste('partidas: "Sortear de novo" só quando há escolha empatada', () => {
  const js4 = es => es.map((e, i) => ({ nome: 'p' + i, estrelas: e }));
  assert.equal(L.escolherCompletar(js4([5, 1, 3, 4]), 3, [{ nome: 'm', estrelas: 3 }], 11, {}, rngSemente(1)).alternativas, false);
  assert.equal(L.escolherCompletar(js4([3, 3, 3, 3]), 3, [{ nome: 'm', estrelas: 3 }], 12, {}, rngSemente(1)).alternativas, true);
});

teste('página ao vivo: só nomes, nunca estrelas', () => {
  let p = jogar(peladaDe13(), 1, 2);
  const r = L.resultadoDaPelada(p, AGORA, ['Marcelo', 'Joanito']);
  const doc = js(L.documentoAoVivo(r, { status: 'andamento', vitorias: p.vitorias, partidas: p.partidas.length }));
  assert.equal(doc.data, '2026-12-06');
  assert.deepEqual(doc.quadra.map(t => t.numero), [1, 3]);
  assert.equal(doc.quadra[0].vitorias, 1);
  assert.deepEqual(doc.fila.map(t => [t.numero, t.faltam]), [[4, 0], [5, 3]]);
  assert.ok(!/estrela|prioridade|mensalista|atrasado/.test(JSON.stringify(doc)));
  assert.deepEqual(Object.keys(doc).sort(), ['data', 'fila', 'goleiros', 'partidas', 'quadra', 'status']);
  // Limites das regras: nome até 60 letras e até 6 goleiros.
  const longo = 'x'.repeat(80);
  const d2 = L.documentoAoVivo({ data: AGORA, goleiros: Array(8).fill(longo), times: [{ numero: 1, emQuadra: true, faltam: 3, jogadores: [{ nome: longo }] }] }, { status: 'sorteado' });
  assert.equal(d2.goleiros.length, 6);
  assert.equal(d2.quadra[0].jogadores[0].length, 60);
});

teste('um celular por vez: dia vai e volta da nuvem sem mostrarEstrelas', () => {
  const p = jogar(peladaDe13(), 1, 2);
  const dia = { texto: 'x', itens: [{ uid: 'a', nome: 'André', goleiro: false, presente: true, prioridade: null }], avisos: [], resultado: null, pelada: p, data: '2026-12-06' };
  const texto = L.diaParaNuvem({ ...dia, mostrarEstrelas: true, espelho: true });
  assert.ok(!texto.includes('mostrarEstrelas') && !texto.includes('espelho'));
  assert.deepEqual(js(L.diaDaNuvem(texto)), js(dia));
  assert.equal(L.diaDaNuvem('{quebrado'), null);
  assert.equal(L.diaDaNuvem('{"itens":3}'), null);
});

teste('um celular por vez: quando a pelada está livre para outro organizador', () => {
  const H = '2026-12-06';
  const base = { itens: [{ nome: 'A' }], pelada: null, data: H };
  assert.equal(L.diaLivre(null, H), true);
  assert.equal(L.diaLivre({ ...base, itens: [] }, H), true);
  assert.equal(L.diaLivre({ ...base, data: '2026-11-29' }, H), true);
  assert.equal(L.diaLivre({ ...base, data: undefined }, H), true);
  assert.equal(L.diaLivre({ ...base, pelada: { status: 'encerrada' } }, H), true);
  assert.equal(L.diaLivre(base, H), false);
  assert.equal(L.diaLivre({ ...base, pelada: { status: 'andamento' } }, H), false);
  // Pelada que passa da meia-noite continua de quem está com ela.
  assert.equal(L.diaLivre({ ...base, data: '2026-12-05', pelada: { status: 'andamento' } }, H), false);
});

if (falhas) { console.log(`\n${falhas} teste(s) falharam`); process.exit(1); }
console.log('\nTodos os testes passaram');

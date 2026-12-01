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
function rngSemente(s) {
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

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
    'Time 3 (1 jogador): I + 3 do time que perder 🎲',
  ].join('\n'));
});

if (falhas) { console.log(`\n${falhas} teste(s) falharam`); process.exit(1); }
console.log('\nTodos os testes passaram');

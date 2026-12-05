#!/usr/bin/env node
/*
 * Gera assets/formas.js: os padrões fixos das formas A e B e os de treino.
 *
 *   node ferramentas/gerar-formas.js          grava assets/formas.js
 *   node ferramentas/gerar-formas.js --ver    também mostra os padrões no terminal
 *
 * Os padrões NÃO são os do Visual Patterns Test. São sorteados com semente
 * fixa e filtrados para reduzir regularidades fáceis de nomear:
 *
 *   1. nenhuma linha ou coluna (de 3 ou mais casas) toda preenchida ou toda vazia;
 *   2. nenhuma sequência de 4 ou mais casas iguais em linha ou em coluna;
 *   3. nenhum padrão simétrico, nem igual ao próprio negativo, por espelhamento
 *      ou rotação que a grade admita;
 *   4. dentro de cada nível, padrões com número parecido de fronteiras entre
 *      casa preenchida e casa vazia (índice de complexidade), distribuídos de
 *      forma equilibrada entre A e B;
 *   5. os seis padrões de um nível não são espelho, rotação ou negativo uns dos
 *      outros, quando a grade tem padrões suficientes para isso.
 *
 * No nível 2 (grade 2 por 2) só existem seis padrões; todos são usados.
 * Esses filtros são uma aproximação. A dificuldade de codificação verbal e a
 * equivalência entre as formas só podem ser estabelecidas com dados.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const G = require('../assets/grades.js');

const SEMENTE = 1999;
const POR_NIVEL = 3;
const TREINO = ['101010', '010101', '110001'];   // grade 2 por 3, fora das formas

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(SEMENTE);
const embaralhar = (v) => { for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };

// ---------- Estrutura da grade: linhas, colunas, vizinhanças e simetrias ----------
function estrutura(nivel) {
  const g = G.gradePara(nivel);
  const indice = new Map(g.casas.map((lc, i) => [lc[0] + ',' + lc[1], i]));
  const em = (l, c) => indice.has(l + ',' + c) ? indice.get(l + ',' + c) : -1;
  const linhas = [], colunas = [];
  for (let l = 0; l < g.linhas; l++) linhas.push(g.casas.map((lc, i) => lc[0] === l ? i : -1).filter(i => i >= 0));
  for (let c = 0; c < g.colunas; c++) colunas.push(g.casas.map((lc, i) => lc[1] === c ? i : -1).filter(i => i >= 0));
  const vizinhos = [];
  g.casas.forEach(([l, c], i) => {
    if (em(l, c + 1) >= 0) vizinhos.push([i, em(l, c + 1)]);
    if (em(l + 1, c) >= 0) vizinhos.push([i, em(l + 1, c)]);
  });
  const R = g.linhas, C = g.colunas;
  const candidatas = [
    ([l, c]) => [l, C - 1 - c],            // espelho esquerda-direita
    ([l, c]) => [R - 1 - l, c],            // espelho cima-baixo
    ([l, c]) => [R - 1 - l, C - 1 - c],    // rotação de 180 graus
  ];
  if (R === C) candidatas.push(
    ([l, c]) => [c, l], ([l, c]) => [C - 1 - c, R - 1 - l],   // diagonais
    ([l, c]) => [c, R - 1 - l], ([l, c]) => [C - 1 - c, l]);  // rotações de 90 graus
  const simetrias = [];
  for (const f of candidatas) {
    const perm = g.casas.map(lc => { const [l, c] = f(lc); return em(l, c); });
    if (perm.every(i => i >= 0)) simetrias.push(perm);   // só vale se a grade cai sobre si mesma
  }
  return { g, n: nivel, total: g.casas.length, linhas, colunas, vizinhos, simetrias };
}

const negativo = (p) => p.replace(/[01]/g, (d) => (d === '1' ? '0' : '1'));
const aplicar = (perm, p) => { const q = new Array(p.length); for (let i = 0; i < p.length; i++) q[perm[i]] = p[i]; return q.join(''); };
const fronteiras = (e, p) => e.vizinhos.reduce((s, [a, b]) => s + (p[a] !== p[b] ? 1 : 0), 0);
const comuns = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) if (p[i] === '1' && q[i] === '1') s++; return s; };

function passaNosFiltros(e, p) {
  for (const faixa of e.linhas.concat(e.colunas)) {
    if (faixa.length < 3) continue;
    let iguais = 1, maior = 1;
    for (let k = 1; k < faixa.length; k++) {
      iguais = p[faixa[k]] === p[faixa[k - 1]] ? iguais + 1 : 1;
      if (iguais > maior) maior = iguais;
    }
    if (maior === faixa.length || maior >= 4) return false;   // faixa uniforme ou sequência longa
  }
  for (const perm of e.simetrias) {
    const q = aplicar(perm, p);
    if (q === p || q === negativo(p)) return false;            // simétrico ou igual ao negativo
  }
  return true;
}

function variantes(e, p) {
  const s = new Set([negativo(p)]);
  for (const perm of e.simetrias) { const q = aplicar(perm, p); s.add(q); s.add(negativo(q)); }
  return s;
}

// ---------- Candidatos de um nível ----------
function todosOsPadroes(total, n) {
  const saida = [];
  const v = new Array(total).fill('0');
  (function passo(inicio, faltam) {
    if (faltam === 0) { saida.push(v.join('')); return; }
    for (let i = inicio; i <= total - faltam; i++) { v[i] = '1'; passo(i + 1, faltam - 1); v[i] = '0'; }
  })(0, n);
  return saida;
}
function amostraDePadroes(total, n, quantos) {
  const vistos = new Set();
  while (vistos.size < quantos) {
    const ordem = embaralhar([...Array(total).keys()]).slice(0, n);
    const v = new Array(total).fill('0');
    ordem.forEach(i => { v[i] = '1'; });
    vistos.add(v.join(''));
  }
  return [...vistos];
}
const combinacoes = (m, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (m - k + i) / i; return Math.round(r); };

function escolher(nivel) {
  const e = estrutura(nivel);
  const quantos = 2 * POR_NIVEL;
  if (nivel === 2) return { e, escolhidos: embaralhar(todosOsPadroes(4, 2)), relaxou: 'todos os padrões da grade' };

  const universo = combinacoes(e.total, e.n) <= 60000 ? embaralhar(todosOsPadroes(e.total, e.n)) : amostraDePadroes(e.total, e.n, 40000);
  const bons = universo.filter(p => passaNosFiltros(e, p) && !TREINO.includes(p));
  const indices = bons.map(p => fronteiras(e, p)).sort((a, b) => a - b);
  const mediana = indices[Math.floor(indices.length / 2)];
  const maxComuns = Math.ceil(0.65 * e.n);

  // Tenta com a faixa de complexidade mais estreita e relaxa só o necessário.
  for (const [folga, semVariantes, limitarComuns] of [[1, true, true], [2, true, true], [3, true, true], [99, true, true], [99, false, true], [99, false, false]]) {
    const escolhidos = [];
    const proibidos = new Set();
    for (const p of bons) {
      if (Math.abs(fronteiras(e, p) - mediana) > folga) continue;
      if (proibidos.has(p) || escolhidos.includes(p)) continue;
      if (limitarComuns && escolhidos.some(q => comuns(p, q) > maxComuns)) continue;
      escolhidos.push(p);
      if (semVariantes) variantes(e, p).forEach(q => proibidos.add(q));
      if (escolhidos.length === quantos) {
        const relaxou = folga === 1 && semVariantes && limitarComuns ? '' :
          'faixa de complexidade ±' + (folga === 99 ? 'livre' : folga) + (semVariantes ? '' : ', variantes admitidas') + (limitarComuns ? '' : ', sem limite de casas em comum');
        return { e, escolhidos, relaxou, candidatos: bons.length, mediana };
      }
    }
  }
  throw new Error('nível ' + nivel + ': padrões insuficientes');
}

// ---------- Montagem das formas ----------
const formas = { A: {}, B: {} };
const relatorio = [];
for (let nivel = G.NIVEL_INICIAL; nivel <= G.NIVEL_FINAL; nivel++) {
  const { e, escolhidos, relaxou, candidatos, mediana } = escolher(nivel);
  // Ordena pela complexidade e reparte A B B A A B, para equilibrar as formas.
  const ordenados = escolhidos.map(p => ({ p, f: fronteiras(e, p) })).sort((x, y) => x.f - y.f);
  const a = [ordenados[0], ordenados[3], ordenados[4]], b = [ordenados[1], ordenados[2], ordenados[5]];
  formas.A[nivel] = embaralhar(a.slice()).map(x => x.p);
  formas.B[nivel] = embaralhar(b.slice()).map(x => x.p);
  relatorio.push({ nivel, casas: e.total, candidatos: candidatos || 6, mediana: mediana === undefined ? '' : mediana,
    fronteirasA: a.map(x => x.f).join(' '), fronteirasB: b.map(x => x.f).join(' '), relaxou: relaxou || '' });
}

// ---------- Conferência final ----------
for (const forma of ['A', 'B']) {
  for (let nivel = G.NIVEL_INICIAL; nivel <= G.NIVEL_FINAL; nivel++) {
    const lista = formas[forma][nivel];
    if (lista.length !== POR_NIVEL) throw new Error('quantidade errada no nível ' + nivel);
    for (const p of lista) {
      if (p.length !== 2 * nivel || (p.match(/1/g) || []).length !== nivel) throw new Error('padrão inválido: ' + p);
    }
  }
}
for (let nivel = G.NIVEL_INICIAL; nivel <= G.NIVEL_FINAL; nivel++) {
  const seis = formas.A[nivel].concat(formas.B[nivel]);
  if (new Set(seis).size !== seis.length) throw new Error('padrão repetido no nível ' + nivel);
}
if (TREINO.some(p => formas.A[3].concat(formas.B[3]).includes(p))) throw new Error('padrão de treino dentro das formas');

// ---------- Saída ----------
const linhaDoNivel = (f, n) => '      ' + n + ': [' + formas[f][n].map(p => "'" + p + "'").join(', ') + ']';
const niveis = Object.keys(formas.A).map(Number);
const arquivo = `/*
 * Padrões das formas A e B e do treino.
 * Arquivo gerado por ferramentas/gerar-formas.js (semente ${SEMENTE}). Não editar à mão.
 *
 * Cada padrão é um texto de 0 e 1, uma posição por casa da grade do nível,
 * na ordem de leitura (linha a linha); 1 = casa preenchida.
 * Estes padrões não são os do Visual Patterns Test.
 */
(function () {
  'use strict';
  var formas = {
    semente: ${SEMENTE},
    treino: [${TREINO.map(p => "'" + p + "'").join(', ')}],
    A: {
${niveis.map(n => linhaDoNivel('A', n)).join(',\n')}
    },
    B: {
${niveis.map(n => linhaDoNivel('B', n)).join(',\n')}
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = formas;
  if (typeof window !== 'undefined') window.MEMORIA_FORMAS = formas;
})();
`;
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'formas.js'), arquivo);

console.log('nível  casas  candidatos  mediana  fronteiras A   fronteiras B   ajuste');
for (const r of relatorio) {
  console.log(String(r.nivel).padStart(5) + String(r.casas).padStart(7) + String(r.candidatos).padStart(12) + String(r.mediana).padStart(9) +
    '  ' + r.fronteirasA.padEnd(15) + r.fronteirasB.padEnd(15) + r.relaxou);
}

if (process.argv.includes('--ver')) {
  const desenhar = (nivel, p) => {
    const g = G.gradePara(nivel);
    const quadro = Array.from({ length: g.linhas }, () => new Array(g.colunas).fill('  '));
    g.casas.forEach(([l, c], i) => { quadro[l][c] = p[i] === '1' ? '##' : '. '; });
    return quadro.map(l => l.join(''));
  };
  for (const n of niveis) {
    console.log('\nNível ' + n + '   A1 A2 A3 | B1 B2 B3');
    const blocos = formas.A[n].concat(formas.B[n]).map(p => desenhar(n, p));
    for (let l = 0; l < blocos[0].length; l++) console.log('  ' + blocos.map(b => b[l]).join('   '));
  }
}

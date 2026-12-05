/**
 * Memória de padrões: recebe os resultados enviados pela página e grava na planilha.
 *
 * Instalação (uma vez):
 *   1. Na planilha, abra Extensões > Apps Script e cole este arquivo no lugar do conteúdo existente.
 *   2. Execute a função configurar e autorize o acesso à planilha.
 *   3. Implantar > Nova implantação > tipo App da Web.
 *      Executar como: Eu. Quem pode acessar: Qualquer pessoa.
 *   4. Copie o URL do app da Web (termina em /exec) para assets/config.js do site.
 *
 * Depois de alterar este arquivo, publique uma nova versão em Implantar > Gerenciar implantações.
 *
 * Abas criadas:
 *   aplicacoes  uma linha por aplicação do teste
 *   tentativas  uma linha por tentativa
 *   resumo      resumo do grupo, refeito a cada resultado recebido
 */

var ABA_APLICACOES = 'aplicacoes';
var ABA_TENTATIVAS = 'tentativas';
var ABA_RESUMO = 'resumo';

var CAB_APLICACOES = [
  'id', 'recebido_em', 'iniciado_em', 'codigo', 'idade', 'anos_estudo', 'ordem_no_aparelho',
  'amplitude', 'tentativas_corretas', 'tentativas_total', 'casas_certas', 'casas_alvo',
  'tempo_medio_ms', 'interrupcoes', 'tela_largura', 'tela_altura', 'toque', 'versao'
];
var CAB_TENTATIVAS = [
  'id', 'ordem', 'nivel', 'tentativa', 'colunas', 'linhas',
  'padrao', 'resposta', 'casas_certas', 'correta', 'tempo_resposta_ms'
];

// Mesmos parâmetros da página (assets/teste.js).
var GRADES = [[2, 2], [2, 3], [3, 3], [3, 4], [4, 4], [4, 5], [5, 5], [5, 6]];
var NIVEL_INICIAL = 2;
var NIVEL_FINAL = 15;
var MAX_TENTATIVAS = 28;

// ---------------------------------------------------------------------------
// Preparo da planilha e menu
// ---------------------------------------------------------------------------

function configurar() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  prepararAba_(planilha, ABA_APLICACOES, CAB_APLICACOES);
  prepararAba_(planilha, ABA_TENTATIVAS, CAB_TENTATIVAS);
  atualizarResumo();
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Memória de padrões')
    .addItem('Atualizar resumo', 'atualizarResumo')
    .addToUi();
}

function prepararAba_(planilha, nome, cabecalho) {
  var aba = planilha.getSheetByName(nome) || planilha.insertSheet(nome);
  if (aba.getLastRow() === 0) {
    aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]).setFontWeight('bold');
    aba.setFrozenRows(1);
    if (nome === ABA_APLICACOES) {
      aba.getRange('A:A').setNumberFormat('@');                    // id como texto
      aba.getRange('B:C').setNumberFormat('dd/MM/yyyy HH:mm:ss');  // datas
      aba.getRange('D:D').setNumberFormat('@');                    // código como texto
      aba.getRange('R:R').setNumberFormat('@');                    // versão como texto
    }
    if (nome === ABA_TENTATIVAS) {
      aba.getRange('A:A').setNumberFormat('@');                    // id como texto
      aba.getRange('G:H').setNumberFormat('@');                    // padrão e resposta como texto
    }
  }
  return aba;
}

// ---------------------------------------------------------------------------
// Recebimento
// ---------------------------------------------------------------------------

function doGet() {
  return json_({ ok: true, servico: 'memoria-de-padroes' });
}

function doPost(e) {
  var trava = LockService.getScriptLock();
  try {
    trava.waitLock(20000);
    var dados = JSON.parse(e && e.postData ? e.postData.contents : '');
    var registro = conferir_(dados);
    var planilha = SpreadsheetApp.getActiveSpreadsheet();
    var aplicacoes = prepararAba_(planilha, ABA_APLICACOES, CAB_APLICACOES);
    var tentativas = prepararAba_(planilha, ABA_TENTATIVAS, CAB_TENTATIVAS);
    if (jaRecebido_(aplicacoes, registro.id)) return json_({ ok: true, repetido: true });

    aplicacoes.appendRow(registro.linhaAplicacao);
    tentativas
      .getRange(tentativas.getLastRow() + 1, 1, registro.linhasTentativas.length, CAB_TENTATIVAS.length)
      .setValues(registro.linhasTentativas);
    atualizarResumo();
    return json_({ ok: true });
  } catch (erro) {
    return json_({ ok: false, erro: String(erro && erro.message ? erro.message : erro) });
  } finally {
    try { trava.releaseLock(); } catch (ignorado) { /* a trava pode não ter sido obtida */ }
  }
}

function json_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

function jaRecebido_(aba, id) {
  var ultima = aba.getLastRow();
  if (ultima < 2) return false;
  var ids = aba.getRange(2, 1, ultima - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Conferência do conteúdo recebido. Os indicadores são recalculados aqui,
// a partir do padrão e da resposta de cada tentativa.
// ---------------------------------------------------------------------------

function gradePara_(nivel) {
  for (var i = 0; i < GRADES.length; i++) {
    if (GRADES[i][0] * GRADES[i][1] >= 2 * nivel) return GRADES[i];
  }
  return GRADES[GRADES.length - 1];
}

function inteiro_(valor, minimo, maximo, nome) {
  if (typeof valor !== 'number' || !isFinite(valor) || Math.floor(valor) !== valor || valor < minimo || valor > maximo) {
    throw new Error(nome + ' fora do esperado');
  }
  return valor;
}

function inteiroOuVazio_(valor, minimo, maximo, nome) {
  if (valor === null || valor === undefined || valor === '') return '';
  return inteiro_(valor, minimo, maximo, nome);
}

function texto_(valor, tamanho) {
  return String(valor === null || valor === undefined ? '' : valor)
    .replace(/[\r\n\t]/g, ' ')
    .replace(/^[=+\-@\s]+/, '')   // não deixa o texto ser lido como fórmula
    .slice(0, tamanho)
    .replace(/\s+$/, '');
}

function casas_(lista, quantidade, total, nome) {
  if (!Array.isArray(lista) || lista.length !== quantidade) throw new Error(nome + ' com quantidade de casas fora do esperado');
  var vistas = {};
  for (var i = 0; i < lista.length; i++) {
    inteiro_(lista[i], 0, total - 1, nome);
    if (vistas[lista[i]]) throw new Error(nome + ' com casa repetida');
    vistas[lista[i]] = true;
  }
  return lista;
}

function maisUm_(lista) {
  var saida = [];
  for (var i = 0; i < lista.length; i++) saida.push(lista[i] + 1);
  return saida.join(' ');
}

function conferir_(d) {
  if (!d || typeof d !== 'object') throw new Error('conteúdo ausente');
  var id = String(d.id || '');
  if (!/^[A-Za-z0-9-]{8,40}$/.test(id)) throw new Error('id fora do esperado');
  var lista = d.tentativas;
  if (!Array.isArray(lista) || lista.length < 2 || lista.length > MAX_TENTATIVAS) {
    throw new Error('quantidade de tentativas fora do esperado');
  }
  var iniciado = new Date(d.iniciado_em);
  if (isNaN(iniciado.getTime())) throw new Error('data fora do esperado');

  var idade = inteiroOuVazio_(d.idade, 6, 110, 'idade');
  var estudo = inteiroOuVazio_(d.anos_estudo, 0, 30, 'anos de estudo');
  var ordem = inteiro_(d.ordem_no_aparelho, 1, 99, 'ordem no aparelho');
  var interrupcoes = inteiro_(d.interrupcoes, 0, 99, 'interrupções');
  var largura = inteiro_(d.tela_largura, 0, 20000, 'largura da tela');
  var altura = inteiro_(d.tela_altura, 0, 20000, 'altura da tela');

  var amplitude = 0, corretas = 0, casasCertas = 0, casasAlvo = 0, tempo = 0;
  var linhas = [];
  for (var i = 0; i < lista.length; i++) {
    var t = lista[i] || {};
    var nivel = inteiro_(t.nivel, NIVEL_INICIAL, NIVEL_FINAL, 'nível');
    var tentativa = inteiro_(t.tentativa, 1, 2, 'tentativa');
    var grade = gradePara_(nivel);
    if (t.colunas !== grade[0] || t.linhas !== grade[1]) throw new Error('grade incompatível com o nível');
    var total = grade[0] * grade[1];
    var padrao = casas_(t.padrao, nivel, total, 'padrão');
    var resposta = casas_(t.resposta, nivel, total, 'resposta');
    var tempoMs = inteiro_(t.tempo_ms, 0, 3600000, 'tempo de resposta');

    var certas = 0;
    for (var k = 0; k < resposta.length; k++) if (padrao.indexOf(resposta[k]) >= 0) certas++;
    var correta = certas === nivel;
    if (correta) { corretas++; if (nivel > amplitude) amplitude = nivel; }
    casasCertas += certas;
    casasAlvo += nivel;
    tempo += tempoMs;
    linhas.push([id, i + 1, nivel, tentativa, grade[0], grade[1], maisUm_(padrao), maisUm_(resposta), certas, correta ? 1 : 0, tempoMs]);
  }

  return {
    id: id,
    linhaAplicacao: [
      id, new Date(), iniciado, texto_(d.codigo, 20), idade, estudo, ordem,
      amplitude, corretas, lista.length, casasCertas, casasAlvo,
      Math.round(tempo / lista.length), interrupcoes, largura, altura, d.toque ? 1 : 0, texto_(d.versao, 12)
    ],
    linhasTentativas: linhas
  };
}

// ---------------------------------------------------------------------------
// Resumo do grupo
// ---------------------------------------------------------------------------

function atualizarResumo() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var aplicacoes = prepararAba_(planilha, ABA_APLICACOES, CAB_APLICACOES);
  var resumo = planilha.getSheetByName(ABA_RESUMO) || planilha.insertSheet(ABA_RESUMO);
  var ultima = aplicacoes.getLastRow();
  var dados = ultima < 2 ? [] : aplicacoes.getRange(2, 1, ultima - 1, CAB_APLICACOES.length).getValues();
  var quadro = montarResumo_(dados);

  resumo.clear();
  resumo.getRange(1, 1, quadro.linhas.length, 4).setValues(quadro.linhas);
  for (var i = 0; i < quadro.titulos.length; i++) {
    resumo.getRange(quadro.titulos[i], 1, 1, 4).setFontWeight('bold');
  }
  resumo.getRange('B2').setNumberFormat('dd/MM/yyyy HH:mm');
  resumo.setColumnWidth(1, 260);
}

function media_(v) {
  if (!v.length) return '';
  var soma = 0;
  for (var i = 0; i < v.length; i++) soma += v[i];
  return soma / v.length;
}
function desvioPadrao_(v) {   // amostral (n - 1)
  if (v.length < 2) return '';
  var m = media_(v), soma = 0;
  for (var i = 0; i < v.length; i++) soma += (v[i] - m) * (v[i] - m);
  return Math.sqrt(soma / (v.length - 1));
}
function mediana_(v) {
  if (!v.length) return '';
  var o = v.slice().sort(function (a, b) { return a - b; });
  var meio = Math.floor(o.length / 2);
  return o.length % 2 ? o[meio] : (o[meio - 1] + o[meio]) / 2;
}
function arredondar_(x) { return x === '' ? '' : Math.round(x * 100) / 100; }

function faixaIdade_(valor) {
  if (valor === '' || valor === null || valor === undefined || isNaN(Number(valor))) return 'Sem informação';
  var n = Number(valor);
  if (n < 18) return 'Até 17';
  if (n < 30) return '18 a 29';
  if (n < 40) return '30 a 39';
  if (n < 50) return '40 a 49';
  if (n < 60) return '50 a 59';
  return '60 ou mais';
}
function faixaEstudo_(valor) {
  if (valor === '' || valor === null || valor === undefined || isNaN(Number(valor))) return 'Sem informação';
  var n = Number(valor);
  if (n <= 8) return 'Até 8';
  if (n <= 11) return '9 a 11';
  if (n <= 15) return '12 a 15';
  return '16 ou mais';
}

// Recebe as linhas da aba aplicacoes (sem o cabeçalho) e devolve o quadro do resumo.
function montarResumo_(dados) {
  var COL_IDADE = 4, COL_ESTUDO = 5, COL_ORDEM = 6, COL_AMPLITUDE = 7;
  var primeiras = [];
  for (var i = 0; i < dados.length; i++) if (Number(dados[i][COL_ORDEM]) === 1) primeiras.push(dados[i]);
  var amplitudes = [];
  for (var j = 0; j < primeiras.length; j++) amplitudes.push(Number(primeiras[j][COL_AMPLITUDE]));

  var linhas = [], titulos = [];
  function titulo(texto) { titulos.push(linhas.length + 1); linhas.push([texto, '', '', '']); }
  function linha(a, b, c, d) {
    linhas.push([a, b === undefined ? '' : b, c === undefined ? '' : c, d === undefined ? '' : d]);
  }
  function porFaixa(nomeDoTitulo, coluna, classificar, ordemDasFaixas) {
    var grupos = {};
    for (var p = 0; p < primeiras.length; p++) {
      var faixa = classificar(primeiras[p][coluna]);
      (grupos[faixa] = grupos[faixa] || []).push(Number(primeiras[p][COL_AMPLITUDE]));
    }
    titulo(nomeDoTitulo);
    linha('Faixa', 'n', 'Média', 'Desvio padrão');
    for (var f = 0; f < ordemDasFaixas.length; f++) {
      var valores = grupos[ordemDasFaixas[f]] || [];
      linha(ordemDasFaixas[f], valores.length, arredondar_(media_(valores)), arredondar_(desvioPadrao_(valores)));
    }
  }

  titulo('Memória de padrões: resumo do grupo');
  linha('Atualizado em', new Date());
  linha('Aplicações recebidas', dados.length);
  linha('Consideradas no resumo', primeiras.length, 'primeira aplicação em cada aparelho');
  linha('');

  titulo('Amplitude');
  linha('Média', arredondar_(media_(amplitudes)));
  linha('Desvio padrão', arredondar_(desvioPadrao_(amplitudes)));
  linha('Mediana', mediana_(amplitudes));
  linha('Mínimo', amplitudes.length ? Math.min.apply(null, amplitudes) : '');
  linha('Máximo', amplitudes.length ? Math.max.apply(null, amplitudes) : '');
  linha('');

  titulo('Distribuição da amplitude');
  linha('Amplitude', 'n', '%');
  if (amplitudes.length) {
    var menor = Math.min.apply(null, amplitudes), maior = Math.max.apply(null, amplitudes);
    for (var a = menor; a <= maior; a++) {
      var n = 0;
      for (var q = 0; q < amplitudes.length; q++) if (amplitudes[q] === a) n++;
      linha(a, n, arredondar_(100 * n / amplitudes.length));
    }
  }
  linha('');

  porFaixa('Amplitude por faixa etária', COL_IDADE, faixaIdade_,
    ['Até 17', '18 a 29', '30 a 39', '40 a 49', '50 a 59', '60 ou mais', 'Sem informação']);
  linha('');
  porFaixa('Amplitude por anos de estudo', COL_ESTUDO, faixaEstudo_,
    ['Até 8', '9 a 11', '12 a 15', '16 ou mais', 'Sem informação']);

  return { linhas: linhas, titulos: titulos };
}

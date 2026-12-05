/**
 * @OnlyCurrentDoc
 */
// A anotação acima limita a autorização do script à planilha em que ele está
// instalado; sem ela, o Google pediria acesso a todas as planilhas da conta.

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
 *   tentativas  uma linha por padrão apresentado
 *   resumo      resumo do grupo, refeito a cada resultado recebido
 *
 * Este script acompanha a versão 2 da tarefa (três padrões por nível, formas A e B).
 */

var ABA_APLICACOES = 'aplicacoes';
var ABA_TENTATIVAS = 'tentativas';
var ABA_RESUMO = 'resumo';
var LARGURA_DO_RESUMO = 9;

var CAB_APLICACOES = [
  'id', 'recebido_em', 'iniciado_em', 'codigo', 'idade', 'anos_estudo', 'forma', 'ordem_na_visita', 'visita',
  'amplitude', 'media_ultimos_tres', 'padroes_sem_erro', 'padroes_total',
  'casas_certas', 'casas_alvo', 'casas_por_engano', 'tempo_medio_ms',
  'interrupcoes', 'tela_largura', 'tela_altura', 'modo_resposta', 'versao'
];
var CAB_TENTATIVAS = [
  'id', 'forma', 'ordem', 'nivel', 'tentativa', 'padrao', 'resposta',
  'casas_certas', 'casas_por_engano', 'casas_omitidas', 'correta', 'casa_px', 'exposicao_ms', 'tempo_resposta_ms'
];

// Mesmos parâmetros da página (assets/teste.js e assets/grades.js).
var NIVEL_INICIAL = 2;
var NIVEL_FINAL = 15;
var TENTATIVAS_POR_NIVEL = 3;
var MAX_TENTATIVAS = (NIVEL_FINAL - NIVEL_INICIAL + 1) * TENTATIVAS_POR_NIVEL;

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
      aba.getRange('G:G').setNumberFormat('@');                    // forma
      aba.getRange('I:I').setNumberFormat('@');                    // visita
      aba.getRange('U:V').setNumberFormat('@');                    // modo de resposta e versão
    }
    if (nome === ABA_TENTATIVAS) {
      aba.getRange('A:B').setNumberFormat('@');                    // id e forma
      aba.getRange('F:G').setNumberFormat('@');                    // padrão e resposta
    }
  }
  return aba;
}

// ---------------------------------------------------------------------------
// Recebimento
// ---------------------------------------------------------------------------

function doGet() {
  return json_({ ok: true, servico: 'memoria-de-padroes', versao: 2 });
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
    // appendRow aplica às datas o formato padrão da planilha (mês/dia em planilhas
    // com localidade dos EUA); o formato dia/mês/ano é reaplicado à linha nova.
    aplicacoes.getRange(aplicacoes.getLastRow(), 2, 1, 2).setNumberFormat('dd/MM/yyyy HH:mm:ss');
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
// Conferência do conteúdo recebido. A sequência de níveis e tentativas tem de
// seguir a regra de aplicação, e os indicadores são recalculados aqui a partir
// do padrão e da resposta de cada tentativa.
// ---------------------------------------------------------------------------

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

function identificador_(valor, nome) {
  var texto = String(valor || '');
  if (!/^[A-Za-z0-9-]{8,40}$/.test(texto)) throw new Error(nome + ' fora do esperado');
  return texto;
}

function casas_(lista, minimo, maximo, total, nome) {
  if (!Array.isArray(lista) || lista.length < minimo || lista.length > maximo) {
    throw new Error(nome + ' com quantidade de casas fora do esperado');
  }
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
  var id = identificador_(d.id, 'id');
  var visita = identificador_(d.visita, 'visita');
  if (d.forma !== 'A' && d.forma !== 'B') throw new Error('forma fora do esperado');
  var lista = d.tentativas;
  if (!Array.isArray(lista) || lista.length < TENTATIVAS_POR_NIVEL || lista.length > MAX_TENTATIVAS) {
    throw new Error('quantidade de tentativas fora do esperado');
  }
  var iniciado = new Date(d.iniciado_em);
  if (isNaN(iniciado.getTime())) throw new Error('data fora do esperado');

  var idade = inteiroOuVazio_(d.idade, 6, 110, 'idade');
  var estudo = inteiroOuVazio_(d.anos_estudo, 0, 30, 'anos de estudo');
  var ordem = inteiro_(d.ordem_na_visita, 1, 99, 'ordem na visita');
  var interrupcoes = inteiro_(d.interrupcoes, 0, 99, 'interrupções');
  var largura = inteiro_(d.tela_largura, 0, 20000, 'largura da tela');
  var altura = inteiro_(d.tela_altura, 0, 20000, 'altura da tela');
  var modo = ['toque', 'mouse', 'caneta', 'teclado', 'misto'].indexOf(d.modo_resposta) >= 0 ? d.modo_resposta : '';

  // Estado esperado pela regra de aplicação.
  var nivel = NIVEL_INICIAL, tentativa = 1, corretasNoNivel = 0, fim = false;
  var amplitude = 0, semErro = 0, casasCertas = 0, casasAlvo = 0, casasEngano = 0, tempo = 0;
  var niveisCorretos = [], linhas = [];

  for (var i = 0; i < lista.length; i++) {
    var t = lista[i] || {};
    if (fim || t.nivel !== nivel || t.tentativa !== tentativa) throw new Error('sequência de tentativas fora do esperado');
    var total = 2 * nivel;   // metade das casas da grade é preenchida
    var padrao = casas_(t.padrao, nivel, nivel, total, 'padrão');
    var resposta = casas_(t.resposta, 1, total, total, 'resposta');
    var ladoDaCasa = inteiro_(t.casa_px, 1, 5000, 'tamanho da casa');
    var exposicao = inteiro_(t.exposicao_ms, 0, 60000, 'tempo de exposição');
    var tempoMs = inteiro_(t.tempo_ms, 0, 3600000, 'tempo de resposta');

    var certas = 0;
    for (var k = 0; k < resposta.length; k++) if (padrao.indexOf(resposta[k]) >= 0) certas++;
    var engano = resposta.length - certas;
    var omitidas = nivel - certas;
    var correta = engano === 0 && omitidas === 0;
    if (correta) { semErro++; niveisCorretos.push(nivel); if (nivel > amplitude) amplitude = nivel; }
    casasCertas += certas;
    casasAlvo += nivel;
    casasEngano += engano;
    tempo += tempoMs;
    linhas.push([id, d.forma, i + 1, nivel, tentativa, maisUm_(padrao), maisUm_(resposta), certas, engano, omitidas, correta ? 1 : 0, ladoDaCasa, exposicao, tempoMs]);

    // Próximo estado.
    if (correta) corretasNoNivel++;
    if (tentativa < TENTATIVAS_POR_NIVEL) {
      tentativa++;
    } else if (corretasNoNivel === 0 || nivel >= NIVEL_FINAL) {
      fim = true;
    } else {
      nivel++; tentativa = 1; corretasNoNivel = 0;
    }
  }
  if (!fim) throw new Error('aplicação incompleta');

  var ultimos = niveisCorretos.slice(-3);
  var media3 = ultimos.length === 3 ? arredondar_((ultimos[0] + ultimos[1] + ultimos[2]) / 3) : '';

  return {
    id: id,
    linhaAplicacao: [
      id, new Date(), iniciado, texto_(d.codigo, 20), idade, estudo, d.forma, ordem, visita,
      amplitude, media3, semErro, lista.length,
      casasCertas, casasAlvo, casasEngano, Math.round(tempo / lista.length),
      interrupcoes, largura, altura, modo, texto_(d.versao, 12)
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
  var tentativas = prepararAba_(planilha, ABA_TENTATIVAS, CAB_TENTATIVAS);
  var resumo = planilha.getSheetByName(ABA_RESUMO) || planilha.insertSheet(ABA_RESUMO);
  var quadro = montarResumo_(linhasDe_(aplicacoes, CAB_APLICACOES.length), linhasDe_(tentativas, CAB_TENTATIVAS.length));

  resumo.clear();
  resumo.getRange(1, 1, quadro.linhas.length, LARGURA_DO_RESUMO).setValues(quadro.linhas);
  for (var i = 0; i < quadro.titulos.length; i++) {
    resumo.getRange(quadro.titulos[i], 1, 1, LARGURA_DO_RESUMO).setFontWeight('bold');
  }
  resumo.getRange('B2').setNumberFormat('dd/MM/yyyy HH:mm');
  resumo.setColumnWidth(1, 300);
}

function linhasDe_(aba, colunas) {
  var ultima = aba.getLastRow();
  return ultima < 2 ? [] : aba.getRange(2, 1, ultima - 1, colunas).getValues();
}

function numeroOuNulo_(valor) {
  if (valor === '' || valor === null || valor === undefined || isNaN(Number(valor))) return null;
  return Number(valor);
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
function percentil_(v, p) {   // interpolação linear entre as posições (método usual das planilhas)
  if (!v.length) return '';
  var o = v.slice().sort(function (a, b) { return a - b; });
  var h = (o.length - 1) * p, base = Math.floor(h);
  return base + 1 < o.length ? o[base] + (h - base) * (o[base + 1] - o[base]) : o[base];
}
function pearson_(x, y) {     // '' com menos de 3 pares ou sem variação
  var n = x.length;
  if (n < 3) return '';
  var mx = media_(x), my = media_(y), sxy = 0, sxx = 0, syy = 0;
  for (var i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) * (x[i] - mx);
    syy += (y[i] - my) * (y[i] - my);
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : '';
}
function arredondar_(x) { return x === '' ? '' : Math.round(x * 100) / 100; }

function faixaIdade_(valor) {
  var n = numeroOuNulo_(valor);
  if (n === null) return 'Sem informação';
  if (n < 18) return 'Até 17';
  if (n < 30) return '18 a 29';
  if (n < 40) return '30 a 39';
  if (n < 50) return '40 a 49';
  if (n < 60) return '50 a 59';
  return '60 ou mais';
}
function faixaEstudo_(valor) {
  var n = numeroOuNulo_(valor);
  if (n === null) return 'Sem informação';
  if (n <= 8) return 'Até 8';
  if (n <= 11) return '9 a 11';
  if (n <= 15) return '12 a 15';
  return '16 ou mais';
}

// Recebe as linhas das abas aplicacoes e tentativas (sem os cabeçalhos) e
// devolve o quadro do resumo. As estatísticas descritivas, a relação com
// idade e escolaridade e a correlação entre formas são as que o artigo de
// Della Sala et al. (1999) relata para o teste original; aqui descrevem
// apenas o grupo que respondeu.
function montarResumo_(dados, tentativas) {
  var A = {}, T = {};
  for (var a = 0; a < CAB_APLICACOES.length; a++) A[CAB_APLICACOES[a]] = a;
  for (var b = 0; b < CAB_TENTATIVAS.length; b++) T[CAB_TENTATIVAS[b]] = b;

  var primeiras = [];
  for (var i = 0; i < dados.length; i++) if (Number(dados[i][A.ordem_na_visita]) === 1) primeiras.push(dados[i]);
  var amplitudes = [];
  for (var j = 0; j < primeiras.length; j++) amplitudes.push(Number(primeiras[j][A.amplitude]));

  var linhas = [], titulos = [];
  function linha() {
    var l = [];
    for (var c = 0; c < LARGURA_DO_RESUMO; c++) l.push(arguments[c] === undefined ? '' : arguments[c]);
    linhas.push(l);
  }
  function titulo(texto) { titulos.push(linhas.length + 1); linha(texto); }

  titulo('Memória de padrões: resumo do grupo');
  linha('Atualizado em', new Date());
  linha('Aplicações recebidas', dados.length);
  linha('Consideradas no resumo', primeiras.length, 'primeira aplicação de cada visita');
  linha('');

  // 1. Amplitude: mesmas estatísticas da tabela descritiva do artigo.
  titulo('Amplitude');
  linha('Média', arredondar_(media_(amplitudes)));
  linha('Mediana', arredondar_(percentil_(amplitudes, 0.5)));
  linha('Desvio padrão', arredondar_(desvioPadrao_(amplitudes)));
  linha('Mínimo', amplitudes.length ? Math.min.apply(null, amplitudes) : '');
  linha('Máximo', amplitudes.length ? Math.max.apply(null, amplitudes) : '');
  linha('Quartil inferior', arredondar_(percentil_(amplitudes, 0.25)));
  linha('Quartil superior', arredondar_(percentil_(amplitudes, 0.75)));
  linha('Percentil 5', arredondar_(percentil_(amplitudes, 0.05)));
  linha('n', amplitudes.length);
  linha('');

  titulo('Distribuição da amplitude');
  linha('Amplitude', 'n', '%');
  if (amplitudes.length) {
    var menor = Math.min.apply(null, amplitudes), maior = Math.max.apply(null, amplitudes);
    for (var v = menor; v <= maior; v++) {
      var n = 0;
      for (var q = 0; q < amplitudes.length; q++) if (amplitudes[q] === v) n++;
      linha(v, n, arredondar_(100 * n / amplitudes.length));
    }
  }
  linha('');

  // 2. Relação com idade e anos de estudo.
  function correlacaoCom(coluna) {
    var x = [], y = [];
    for (var p = 0; p < primeiras.length; p++) {
      var valor = numeroOuNulo_(primeiras[p][coluna]);
      if (valor !== null) { x.push(valor); y.push(Number(primeiras[p][A.amplitude])); }
    }
    return [arredondar_(pearson_(x, y)), x.length];
  }
  var rIdade = correlacaoCom(A.idade), rEstudo = correlacaoCom(A.anos_estudo);
  titulo('Correlação da amplitude com idade e anos de estudo');
  linha('Variável', 'r de Pearson', 'n');
  linha('Idade', rIdade[0], rIdade[1]);
  linha('Anos de estudo', rEstudo[0], rEstudo[1]);
  linha('');

  function porFaixa(nomeDoTitulo, coluna, classificar, ordemDasFaixas) {
    var grupos = {};
    for (var p = 0; p < primeiras.length; p++) {
      var faixa = classificar(primeiras[p][coluna]);
      (grupos[faixa] = grupos[faixa] || []).push(Number(primeiras[p][A.amplitude]));
    }
    titulo(nomeDoTitulo);
    linha('Faixa', 'n', 'Média', 'Desvio padrão');
    for (var f = 0; f < ordemDasFaixas.length; f++) {
      var valores = grupos[ordemDasFaixas[f]] || [];
      linha(ordemDasFaixas[f], valores.length, arredondar_(media_(valores)), arredondar_(desvioPadrao_(valores)));
    }
  }
  porFaixa('Amplitude por faixa etária', A.idade, faixaIdade_,
    ['Até 17', '18 a 29', '30 a 39', '40 a 49', '50 a 59', '60 ou mais', 'Sem informação']);
  linha('');
  porFaixa('Amplitude por anos de estudo', A.anos_estudo, faixaEstudo_,
    ['Até 8', '9 a 11', '12 a 15', '16 ou mais', 'Sem informação']);
  linha('');

  // 3. Formas A e B.
  titulo('Amplitude por forma');
  linha('Forma', 'n', 'Média', 'Desvio padrão');
  var formas = ['A', 'B'];
  for (var fi = 0; fi < formas.length; fi++) {
    var daForma = [];
    for (var p2 = 0; p2 < primeiras.length; p2++) {
      if (String(primeiras[p2][A.forma]) === formas[fi]) daForma.push(Number(primeiras[p2][A.amplitude]));
    }
    linha(formas[fi], daForma.length, arredondar_(media_(daForma)), arredondar_(desvioPadrao_(daForma)));
  }
  linha('');

  // Formas paralelas: visitas com a primeira e a segunda aplicação (uma de cada forma).
  var porVisita = {};
  for (var d2 = 0; d2 < dados.length; d2++) {
    var ordem = Number(dados[d2][A.ordem_na_visita]);
    if (ordem !== 1 && ordem !== 2) continue;
    var chave = String(dados[d2][A.visita]);
    porVisita[chave] = porVisita[chave] || {};
    porVisita[chave][String(dados[d2][A.forma])] = Number(dados[d2][A.amplitude]);
  }
  var paresA = [], paresB = [];
  for (var visita in porVisita) {
    if (porVisita[visita].A !== undefined && porVisita[visita].B !== undefined) {
      paresA.push(porVisita[visita].A);
      paresB.push(porVisita[visita].B);
    }
  }
  titulo('Formas paralelas na mesma visita');
  linha('Pares (quem fez A e B)', paresA.length);
  linha('r de Pearson entre as formas', arredondar_(pearson_(paresA, paresB)));
  linha('Média da forma A', arredondar_(media_(paresA)));
  linha('Média da forma B', arredondar_(media_(paresB)));
  linha('');

  // 4. Itens: proporção de padrões reproduzidos sem erro, por forma, nível e posição.
  var considerar = {};
  for (var d3 = 0; d3 < dados.length; d3++) {
    var ord = Number(dados[d3][A.ordem_na_visita]);
    if (ord === 1 || ord === 2) considerar[String(dados[d3][A.id])] = true;   // cada forma vista uma vez
  }
  var itens = {};
  for (var t = 0; t < tentativas.length; t++) {
    if (!considerar[String(tentativas[t][T.id])]) continue;
    var k = String(tentativas[t][T.forma]) + '|' + Number(tentativas[t][T.nivel]) + '|' + Number(tentativas[t][T.tentativa]);
    itens[k] = itens[k] || { n: 0, certos: 0 };
    itens[k].n++;
    itens[k].certos += Number(tentativas[t][T.correta]) === 1 ? 1 : 0;
  }
  function proporcao(forma, nivel, posicao) {
    var item = itens[forma + '|' + nivel + '|' + posicao];
    return item ? arredondar_(item.certos / item.n) : '';
  }
  function respondentes(forma, nivel) {
    var item = itens[forma + '|' + nivel + '|1'];
    return item ? item.n : 0;
  }
  titulo('Proporção de padrões sem erro, por item');
  linha('Casas no padrão', 'n (forma A)', 'A1', 'A2', 'A3', 'n (forma B)', 'B1', 'B2', 'B3');
  for (var nv = NIVEL_INICIAL; nv <= NIVEL_FINAL; nv++) {
    var nA = respondentes('A', nv), nB = respondentes('B', nv);
    if (!nA && !nB) continue;
    linha(nv, nA, proporcao('A', nv, 1), proporcao('A', nv, 2), proporcao('A', nv, 3),
      nB, proporcao('B', nv, 1), proporcao('B', nv, 2), proporcao('B', nv, 3));
  }

  return { linhas: linhas, titulos: titulos };
}

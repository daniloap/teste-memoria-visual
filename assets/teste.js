/*
 * Memória de padrões: tarefa de amplitude de padrões visuais.
 * Demonstração sem normas e sem valor diagnóstico.
 * A primeira parte do arquivo contém a lógica pura (testável com Node);
 * a segunda parte liga essa lógica à página.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // Parâmetros da tarefa
  // ------------------------------------------------------------------
  var VERSAO = '1.1.0';
  var GRADES = [[2, 2], [2, 3], [3, 3], [3, 4], [4, 4], [4, 5], [5, 5], [5, 6]]; // [colunas, linhas]
  var NIVEL_INICIAL = 2;        // casas preenchidas no primeiro nível
  var NIVEL_FINAL = 15;         // casas preenchidas no último nível
  var TENTATIVAS_POR_NIVEL = 2;
  var TEMPO_PREPARO = 800;      // ms com a grade vazia antes do padrão
  var TEMPO_EXPOSICAO = 3000;   // ms com o padrão visível
  var TEMPO_INTERVALO = 1000;   // ms sem a grade antes da resposta
  var TEMPO_LIMITE_ENVIO = 20000; // ms de espera pela resposta da planilha

  // ------------------------------------------------------------------
  // Lógica pura
  // ------------------------------------------------------------------

  // Menor grade com pelo menos o dobro de casas do nível (cerca de metade preenchida).
  function gradePara(nivel) {
    for (var i = 0; i < GRADES.length; i++) {
      if (GRADES[i][0] * GRADES[i][1] >= 2 * nivel) {
        return { colunas: GRADES[i][0], linhas: GRADES[i][1] };
      }
    }
    var ultima = GRADES[GRADES.length - 1];
    return { colunas: ultima[0], linhas: ultima[1] };
  }

  function mesmoPadrao(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // Sorteia `nivel` casas distintas entre `total`, em ordem crescente de índice.
  function sortearPadrao(nivel, total, anterior, aleatorio) {
    var rnd = aleatorio || Math.random;
    var padrao;
    var voltas = 0;
    do {
      var indices = [];
      for (var i = 0; i < total; i++) indices.push(i);
      for (var j = 0; j < nivel; j++) {
        var k = j + Math.floor(rnd() * (total - j));
        var tmp = indices[j]; indices[j] = indices[k]; indices[k] = tmp;
      }
      padrao = indices.slice(0, nivel).sort(function (x, y) { return x - y; });
      voltas++;
    } while (mesmoPadrao(padrao, anterior) && voltas < 20);
    return padrao;
  }

  // Compara resposta e padrão.
  function corrigir(alvo, resposta) {
    var acertos = [], enganos = [], omitidas = [];
    resposta.forEach(function (c) { (alvo.indexOf(c) >= 0 ? acertos : enganos).push(c); });
    alvo.forEach(function (c) { if (resposta.indexOf(c) < 0) omitidas.push(c); });
    return {
      acertos: acertos, enganos: enganos, omitidas: omitidas,
      correta: enganos.length === 0 && omitidas.length === 0
    };
  }

  // Regra de progressão: duas tentativas por nível; avança com pelo menos uma
  // correta; encerra com as duas incorretas ou ao fim do último nível.
  function estadoInicial() {
    return { nivel: NIVEL_INICIAL, tentativa: 1, corretasNoNivel: 0, fim: false };
  }
  function proximoEstado(estado, correta) {
    var corretas = estado.corretasNoNivel + (correta ? 1 : 0);
    if (estado.tentativa < TENTATIVAS_POR_NIVEL) {
      return { nivel: estado.nivel, tentativa: estado.tentativa + 1, corretasNoNivel: corretas, fim: false };
    }
    if (corretas === 0 || estado.nivel >= NIVEL_FINAL) {
      return { nivel: estado.nivel, tentativa: estado.tentativa, corretasNoNivel: corretas, fim: true };
    }
    return { nivel: estado.nivel + 1, tentativa: 1, corretasNoNivel: 0, fim: false };
  }

  // Indicadores finais a partir do registro das tentativas.
  function resumir(tentativas) {
    var amplitude = 0, corretas = 0, casasCertas = 0, casasAlvo = 0, tempo = 0;
    tentativas.forEach(function (t) {
      if (t.correta) { corretas++; if (t.nivel > amplitude) amplitude = t.nivel; }
      casasCertas += t.acertos.length;
      casasAlvo += t.alvo.length;
      tempo += t.tempoMs;
    });
    return {
      amplitude: amplitude,
      corretas: corretas,
      total: tentativas.length,
      casasCertas: casasCertas,
      casasAlvo: casasAlvo,
      tempoMedioMs: tentativas.length ? tempo / tentativas.length : 0
    };
  }

  // Confere os campos opcionais de identificação. Campo vazio vira null.
  function validarIdentificacao(codigo, idadeTexto, estudoTexto) {
    function inteiro(texto, minimo, maximo) {
      var t = String(texto == null ? '' : texto).trim();
      if (t === '') return { valor: null, valido: true };
      var n = Number(t);
      return { valor: n, valido: /^\d{1,3}$/.test(t) && n >= minimo && n <= maximo };
    }
    var idade = inteiro(idadeTexto, 6, 110);
    var estudo = inteiro(estudoTexto, 0, 30);
    var erro = null;
    if (!idade.valido) erro = 'Informe a idade em anos completos, entre 6 e 110, ou deixe o campo vazio.';
    else if (!estudo.valido) erro = 'Informe os anos de estudo com um número entre 0 e 30, ou deixe o campo vazio.';
    return {
      erro: erro,
      codigo: String(codigo == null ? '' : codigo).replace(/[;"\r\n\t]/g, ' ').trim().slice(0, 20),
      idade: idade.valido ? idade.valor : null,
      anosEstudo: estudo.valido ? estudo.valor : null
    };
  }

  function vazioSeNulo(v) { return v == null ? '' : v; }

  function paraCsv(tentativas, sessao) {
    var s = sessao || {};
    var linhas = ['id;codigo;idade;anos_estudo;ordem;nivel;tentativa;colunas;linhas;padrao;resposta;casas_certas;correta;tempo_resposta_ms'];
    tentativas.forEach(function (t, i) {
      var mais1 = function (c) { return c + 1; };
      linhas.push([
        s.id || '', s.codigo || '', vazioSeNulo(s.idade), vazioSeNulo(s.anosEstudo),
        i + 1, t.nivel, t.tentativa, t.colunas, t.linhas,
        t.alvo.map(mais1).join(' '), t.resposta.map(mais1).join(' '),
        t.acertos.length, t.correta ? 1 : 0, Math.round(t.tempoMs)
      ].join(';'));
    });
    return linhas.join('\r\n') + '\r\n';
  }

  // Conteúdo enviado à planilha. Os índices das casas seguem base zero;
  // o script da planilha confere tudo e recalcula os indicadores.
  function montarEnvio(sessao, tentativas) {
    return {
      id: sessao.id,
      versao: VERSAO,
      iniciado_em: sessao.iniciadoEm,
      codigo: sessao.codigo || '',
      idade: sessao.idade == null ? null : sessao.idade,
      anos_estudo: sessao.anosEstudo == null ? null : sessao.anosEstudo,
      ordem_no_aparelho: sessao.ordem,
      interrupcoes: sessao.interrupcoes,
      tela_largura: sessao.telaLargura,
      tela_altura: sessao.telaAltura,
      toque: !!sessao.toque,
      tentativas: tentativas.map(function (t) {
        return {
          nivel: t.nivel, tentativa: t.tentativa, colunas: t.colunas, linhas: t.linhas,
          padrao: t.alvo, resposta: t.resposta, tempo_ms: Math.round(t.tempoMs)
        };
      })
    };
  }

  var logica = {
    VERSAO: VERSAO, GRADES: GRADES, NIVEL_INICIAL: NIVEL_INICIAL, NIVEL_FINAL: NIVEL_FINAL,
    TENTATIVAS_POR_NIVEL: TENTATIVAS_POR_NIVEL,
    gradePara: gradePara, sortearPadrao: sortearPadrao, corrigir: corrigir,
    estadoInicial: estadoInicial, proximoEstado: proximoEstado,
    resumir: resumir, validarIdentificacao: validarIdentificacao,
    paraCsv: paraCsv, montarEnvio: montarEnvio
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = logica;
  if (typeof window !== 'undefined') window.MemoriaDePadroes = logica;
  if (typeof document === 'undefined') return;

  // ------------------------------------------------------------------
  // Interface
  // ------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    var telaInstrucoes = document.getElementById('tela-instrucoes');
    if (!telaInstrucoes) return; // este arquivo só age na página do teste

    var config = window.MEMORIA_CONFIG || {};
    var endpoint = typeof config.endpoint === 'string' ? config.endpoint.trim() : '';

    var telas = {
      instrucoes: telaInstrucoes,
      identificacao: document.getElementById('tela-identificacao'),
      tentativa: document.getElementById('tela-tentativa'),
      pausa: document.getElementById('tela-pausa'),
      resultado: document.getElementById('tela-resultado')
    };
    var elSituacao = document.getElementById('situacao');
    var elGrade = document.getElementById('grade');
    var elOrientacao = document.getElementById('orientacao');
    var btnConfirmar = document.getElementById('btn-confirmar');
    var elPausaTitulo = document.getElementById('pausa-titulo');
    var elPausaTexto = document.getElementById('pausa-texto');
    var elPausaGrade = document.getElementById('pausa-grade');
    var btnPausaPrincipal = document.getElementById('pausa-principal');
    var btnPausaSecundario = document.getElementById('pausa-secundario');
    var elEnvio = document.getElementById('envio-situacao');
    var btnReenviar = document.getElementById('btn-reenviar');

    var participante = { codigo: '', idade: null, anosEstudo: null, enviar: false };
    var ordemNoAparelho = 0;  // quantas vezes o teste foi iniciado nesta página
    var sessao = null;        // dados da aplicação em andamento
    var estado = null;        // progressão do teste
    var tentativas = [];      // registro das tentativas pontuadas
    var atual = null;         // tentativa em andamento
    var temporizadores = [];
    var ultimoPadrao = null;

    function mostrar(nome) {
      Object.keys(telas).forEach(function (k) { telas[k].hidden = (k !== nome); });
      window.scrollTo(0, 0);
    }
    function agendar(fn, ms) { temporizadores.push(setTimeout(fn, ms)); }
    function cancelarTemporizadores() { temporizadores.forEach(clearTimeout); temporizadores = []; }
    function orientar(titulo, detalhe) {
      elOrientacao.innerHTML = '';
      var forte = document.createElement('strong');
      forte.textContent = titulo;
      elOrientacao.appendChild(forte);
      if (detalhe) elOrientacao.appendChild(document.createTextNode(detalhe));
    }
    function casas(n) { return n + (n === 1 ? ' casa' : ' casas'); }
    function novoId() {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
      var s = '';
      for (var i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
      return s;
    }

    function montarGrade(el, colunas, linhas, interativa) {
      el.innerHTML = '';
      el.style.setProperty('--colunas', colunas);
      for (var i = 0; i < colunas * linhas; i++) {
        var c = document.createElement(interativa ? 'button' : 'div');
        c.className = 'casa';
        if (interativa) {
          c.type = 'button';
          c.disabled = true;
          c.setAttribute('aria-pressed', 'false');
          c.setAttribute('aria-label', 'Linha ' + (Math.floor(i / colunas) + 1) + ', coluna ' + (i % colunas + 1));
          c.dataset.indice = i;
        }
        el.appendChild(c);
      }
    }

    function pausa(opcoes) {
      elPausaTitulo.textContent = opcoes.titulo;
      elPausaTexto.textContent = opcoes.texto || '';
      elPausaGrade.hidden = !opcoes.padrao;
      if (opcoes.padrao) {
        montarGrade(elPausaGrade, opcoes.padrao.colunas, opcoes.padrao.linhas, false);
        opcoes.padrao.alvo.forEach(function (i) { elPausaGrade.children[i].classList.add('cheia'); });
      }
      btnPausaPrincipal.textContent = opcoes.principal.rotulo;
      btnPausaPrincipal.onclick = opcoes.principal.acao;
      btnPausaSecundario.hidden = !opcoes.secundario;
      if (opcoes.secundario) {
        btnPausaSecundario.textContent = opcoes.secundario.rotulo;
        btnPausaSecundario.onclick = opcoes.secundario.acao;
      }
      mostrar('pausa');
      btnPausaPrincipal.focus();
    }

    // ---------------- Identificação ----------------
    document.getElementById('bloco-envio').hidden = !endpoint;
    document.getElementById('btn-continuar').addEventListener('click', function () {
      mostrar('identificacao');
      document.getElementById('identificacao-titulo').focus();
    });
    document.getElementById('form-identificacao').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = validarIdentificacao(
        document.getElementById('campo-codigo').value,
        document.getElementById('campo-idade').value,
        document.getElementById('campo-estudo').value
      );
      var elErro = document.getElementById('erro-identificacao');
      elErro.hidden = !v.erro;
      elErro.textContent = v.erro || '';
      if (v.erro) return;
      participante = {
        codigo: v.codigo, idade: v.idade, anosEstudo: v.anosEstudo,
        enviar: !!endpoint && document.getElementById('campo-enviar').checked
      };
      iniciarTentativa(true);
    });

    document.getElementById('form-identificacao').addEventListener('input', function () {
      document.getElementById('erro-identificacao').hidden = true;
    });

    // ---------------- Uma tentativa: preparo, exposição, intervalo e resposta ----------------
    function iniciarTentativa(treino) {
      cancelarTemporizadores();
      var nivel = treino ? NIVEL_INICIAL : estado.nivel;
      var g = gradePara(nivel);
      var alvo = sortearPadrao(nivel, g.colunas * g.linhas, ultimoPadrao);
      ultimoPadrao = alvo;
      atual = { treino: treino, nivel: nivel, colunas: g.colunas, linhas: g.linhas, alvo: alvo, fase: 'preparo', inicio: 0 };

      elSituacao.textContent = treino
        ? 'Treino'
        : 'Nível ' + nivel + ', tentativa ' + estado.tentativa + ' de ' + TENTATIVAS_POR_NIVEL;
      montarGrade(elGrade, g.colunas, g.linhas, true);
      elGrade.classList.remove('oculta');
      btnConfirmar.disabled = true;
      orientar('Prepare-se');
      mostrar('tentativa');

      agendar(function () {
        atual.fase = 'exposicao';
        alvo.forEach(function (i) { elGrade.children[i].classList.add('cheia'); });
        orientar('Observe o padrão');
        agendar(function () {
          atual.fase = 'intervalo';
          alvo.forEach(function (i) { elGrade.children[i].classList.remove('cheia'); });
          elGrade.classList.add('oculta');
          orientar('Aguarde');
          agendar(function () {
            atual.fase = 'resposta';
            elGrade.classList.remove('oculta');
            Array.prototype.forEach.call(elGrade.children, function (c) { c.disabled = false; });
            atualizarContagem();
            atual.inicio = performance.now();
          }, TEMPO_INTERVALO);
        }, TEMPO_EXPOSICAO);
      }, TEMPO_PREPARO);
    }

    function marcadas() {
      var lista = [];
      Array.prototype.forEach.call(elGrade.children, function (c, i) {
        if (c.getAttribute('aria-pressed') === 'true') lista.push(i);
      });
      return lista;
    }
    function atualizarContagem() {
      var n = marcadas().length;
      orientar(
        'Toque nas ' + casas(atual.nivel) + ' que estavam preenchidas',
        n + ' de ' + atual.nivel + ' marcadas'
      );
      btnConfirmar.disabled = (n !== atual.nivel);
    }

    elGrade.addEventListener('click', function (ev) {
      var c = ev.target.closest('.casa');
      if (!c || !atual || atual.fase !== 'resposta') return;
      var marcada = c.getAttribute('aria-pressed') === 'true';
      if (!marcada && marcadas().length >= atual.nivel) {
        orientar(
          'Você já marcou ' + casas(atual.nivel),
          'Toque em uma casa marcada para desmarcar e trocar.'
        );
        return;
      }
      c.setAttribute('aria-pressed', marcada ? 'false' : 'true');
      atualizarContagem();
    });

    btnConfirmar.addEventListener('click', function () {
      if (!atual || atual.fase !== 'resposta') return;
      var tempoMs = performance.now() - atual.inicio;
      var resposta = marcadas();
      var correcao = corrigir(atual.alvo, resposta);
      atual.fase = 'fim';

      if (atual.treino) {
        var n = correcao.acertos.length;
        pausa({
          titulo: correcao.correta ? 'Treino correto' : 'Treino com erro',
          texto: correcao.correta
            ? 'Você marcou as ' + casas(atual.nivel) + ' do padrão. No teste, os padrões ficam maiores a cada nível e a página não informa se a resposta está certa.'
            : 'Você acertou ' + n + ' de ' + casas(atual.nivel) + '. O padrão era este:',
          padrao: correcao.correta ? null : { colunas: atual.colunas, linhas: atual.linhas, alvo: atual.alvo },
          principal: { rotulo: 'Começar o teste', acao: comecarTeste },
          secundario: { rotulo: 'Repetir o treino', acao: function () { iniciarTentativa(true); } }
        });
        return;
      }

      tentativas.push({
        nivel: atual.nivel, tentativa: estado.tentativa,
        colunas: atual.colunas, linhas: atual.linhas,
        alvo: atual.alvo, resposta: resposta,
        acertos: correcao.acertos, enganos: correcao.enganos, omitidas: correcao.omitidas,
        correta: correcao.correta, tempoMs: tempoMs
      });
      estado = proximoEstado(estado, correcao.correta);
      if (estado.fim) { mostrarResultado(); return; }
      pausa({
        titulo: 'Resposta registrada',
        texto: 'A seguir: nível ' + estado.nivel + ', tentativa ' + estado.tentativa + ' de ' + TENTATIVAS_POR_NIVEL + '.',
        principal: { rotulo: 'Mostrar o próximo padrão', acao: function () { iniciarTentativa(false); } }
      });
    });

    // Se a página sair da tela antes da resposta, a tentativa é refeita com outro padrão.
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden || !atual) return;
      if (atual.fase !== 'preparo' && atual.fase !== 'exposicao' && atual.fase !== 'intervalo') return;
      cancelarTemporizadores();
      var treino = atual.treino;
      atual.fase = 'fim';
      if (!treino && sessao) sessao.interrupcoes++;
      pausa({
        titulo: 'Tentativa interrompida',
        texto: 'A página saiu da tela antes da resposta. A tentativa será refeita com outro padrão.',
        principal: { rotulo: 'Refazer a tentativa', acao: function () { iniciarTentativa(treino); } }
      });
    });

    function comecarTeste() {
      ordemNoAparelho++;
      sessao = {
        id: novoId(),
        iniciadoEm: new Date().toISOString(),
        codigo: participante.codigo, idade: participante.idade, anosEstudo: participante.anosEstudo,
        ordem: ordemNoAparelho,
        interrupcoes: 0,
        telaLargura: window.screen ? window.screen.width : 0,
        telaAltura: window.screen ? window.screen.height : 0,
        toque: !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
      };
      estado = estadoInicial();
      tentativas = [];
      iniciarTentativa(false);
    }

    // ---------------- Resultado ----------------
    function numero(v, casasDecimais) {
      return v.toLocaleString('pt-BR', { minimumFractionDigits: casasDecimais, maximumFractionDigits: casasDecimais });
    }
    function miniGrade(colunas, linhas, classePorIndice, descricao) {
      var el = document.createElement('span');
      el.className = 'mini';
      el.style.setProperty('--colunas', colunas);
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', descricao);
      for (var i = 0; i < colunas * linhas; i++) {
        var c = document.createElement('i');
        if (classePorIndice[i]) c.className = classePorIndice[i];
        el.appendChild(c);
      }
      return el;
    }
    function texto(id, valor) { document.getElementById(id).textContent = valor; }

    function mostrarResultado() {
      var r = resumir(tentativas);
      texto('res-amplitude', r.amplitude ? casas(r.amplitude) : 'menor que ' + NIVEL_INICIAL);
      texto('res-corretas', r.corretas + ' de ' + r.total);
      texto('res-casas', r.casasCertas + ' de ' + r.casasAlvo + ' (' + numero(100 * r.casasCertas / r.casasAlvo, 0) + '%)');
      texto('res-tempo', numero(r.tempoMedioMs / 1000, 1) + ' s');

      texto('res-data', new Date(sessao.iniciadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }));
      texto('res-codigo', sessao.codigo || 'não informado');
      texto('res-idade', sessao.idade == null ? 'não informada' : sessao.idade + ' anos');
      texto('res-estudo', sessao.anosEstudo == null ? 'não informados' : String(sessao.anosEstudo));
      texto('res-aparelho', sessao.telaLargura + ' por ' + sessao.telaAltura + (sessao.toque ? ', tela de toque' : ', sem tela de toque'));
      texto('res-aplicacao', sessao.ordem + 'ª neste aparelho' + (sessao.interrupcoes ? ', ' + sessao.interrupcoes + ' tentativa(s) refeita(s) por interrupção' : ''));

      var corpo = document.getElementById('registro-corpo');
      corpo.innerHTML = '';
      tentativas.forEach(function (t) {
        var tr = document.createElement('tr');
        var th = document.createElement('th');
        th.scope = 'row';
        th.textContent = t.nivel + '.' + t.tentativa;
        tr.appendChild(th);

        var classesAlvo = {}, classesResp = {};
        t.alvo.forEach(function (i) { classesAlvo[i] = 'a'; });
        t.acertos.forEach(function (i) { classesResp[i] = 'a'; });
        t.enganos.forEach(function (i) { classesResp[i] = 'e'; });
        t.omitidas.forEach(function (i) { classesResp[i] = 'o'; });

        var tdAlvo = document.createElement('td');
        tdAlvo.appendChild(miniGrade(t.colunas, t.linhas, classesAlvo,
          'Padrão com ' + casas(t.nivel) + ' em grade de ' + t.colunas + ' por ' + t.linhas));
        tr.appendChild(tdAlvo);

        var tdResp = document.createElement('td');
        tdResp.appendChild(miniGrade(t.colunas, t.linhas, classesResp,
          'Resposta com ' + t.acertos.length + ' certas, ' + t.enganos.length + ' por engano e ' + t.omitidas.length + ' omitidas'));
        tr.appendChild(tdResp);

        var tdCertas = document.createElement('td');
        tdCertas.textContent = t.acertos.length + ' de ' + t.nivel;
        tr.appendChild(tdCertas);

        var tdTempo = document.createElement('td');
        tdTempo.textContent = numero(t.tempoMs / 1000, 1) + ' s';
        tr.appendChild(tdTempo);
        corpo.appendChild(tr);
      });

      mostrar('resultado');
      document.getElementById('resultado-titulo').focus();
      enviarResultado();
    }

    // ---------------- Envio para a planilha (só com autorização) ----------------
    function situacaoDoEnvio(mensagem, permitirNovaTentativa) {
      elEnvio.hidden = !mensagem;
      elEnvio.textContent = mensagem || '';
      btnReenviar.hidden = !permitirNovaTentativa;
    }
    function enviarResultado() {
      if (!endpoint || !participante.enviar) {
        situacaoDoEnvio(endpoint ? 'Este resultado não foi enviado. Ele existe só neste aparelho.' : '', false);
        return;
      }
      var envio = montarEnvio(sessao, tentativas);
      var idDoEnvio = sessao.id;
      situacaoDoEnvio('Enviando o resultado para a planilha.', false);

      var controle = typeof AbortController === 'function' ? new AbortController() : null;
      var limite = setTimeout(function () { if (controle) controle.abort(); }, TEMPO_LIMITE_ENVIO);
      fetch(endpoint, {
        method: 'POST',
        // text/plain evita a consulta prévia (preflight), que o Apps Script não responde
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(envio),
        signal: controle ? controle.signal : undefined
      })
        .then(function (resposta) { return resposta.json(); })
        .then(function (corpo) {
          clearTimeout(limite);
          if (!sessao || sessao.id !== idDoEnvio) return;
          if (corpo && corpo.ok) situacaoDoEnvio('Resultado enviado para a planilha.', false);
          else situacaoDoEnvio('A planilha recusou o resultado' + (corpo && corpo.erro ? ' (' + corpo.erro + ')' : '') + '. Baixe o CSV para não perder os dados.', true);
        })
        .catch(function () {
          clearTimeout(limite);
          if (!sessao || sessao.id !== idDoEnvio) return;
          situacaoDoEnvio('Não foi possível confirmar o envio. Verifique a conexão e tente de novo, ou baixe o CSV.', true);
        });
    }

    btnReenviar.addEventListener('click', enviarResultado);
    document.getElementById('btn-refazer').addEventListener('click', comecarTeste);
    document.getElementById('btn-imprimir').addEventListener('click', function () { window.print(); });
    document.getElementById('btn-csv').addEventListener('click', function () {
      var blob = new Blob(['﻿' + paraCsv(tentativas, sessao)], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'memoria-de-padroes.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  });
})();

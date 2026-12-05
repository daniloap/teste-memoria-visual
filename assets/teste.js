/*
 * Memória de padrões: tarefa de amplitude de padrões visuais.
 * Demonstração sem normas e sem valor diagnóstico.
 *
 * O procedimento segue o descrito por Della Sala et al. (1999): metade das
 * casas preenchidas, três padrões por nível, 3 segundos de exposição, término
 * quando nenhum padrão do nível é reproduzido. Os padrões são próprios desta
 * versão (assets/formas.js).
 *
 * A primeira parte do arquivo contém a lógica pura (testável com Node);
 * a segunda parte liga essa lógica à página.
 */
(function () {
  'use strict';

  var EM_NODE = typeof module !== 'undefined' && module.exports;
  var GRADES = EM_NODE ? require('./grades.js') : window.MEMORIA_GRADES;
  var FORMAS = EM_NODE ? require('./formas.js') : window.MEMORIA_FORMAS;

  // ------------------------------------------------------------------
  // Parâmetros da tarefa
  // ------------------------------------------------------------------
  var VERSAO = '2.0.0';
  var NIVEL_INICIAL = GRADES.NIVEL_INICIAL;   // 2 casas preenchidas
  var NIVEL_FINAL = GRADES.NIVEL_FINAL;       // 15 casas preenchidas
  var TENTATIVAS_POR_NIVEL = 3;
  var NIVEL_DO_TREINO = 3;
  var TEMPO_PREPARO = 800;        // ms com a grade vazia antes do padrão
  var TEMPO_EXPOSICAO = 3000;     // ms com o padrão visível
  var TEMPO_INTERVALO = 1000;     // ms sem a grade antes da resposta
  var TEMPO_LIMITE_ENVIO = 20000; // ms de espera pela resposta da planilha

  var gradePara = GRADES.gradePara;

  // ------------------------------------------------------------------
  // Lógica pura
  // ------------------------------------------------------------------

  // '0110' -> [1, 2]: índices das casas preenchidas.
  function casasDoPadrao(texto) {
    var casas = [];
    for (var i = 0; i < texto.length; i++) if (texto.charAt(i) === '1') casas.push(i);
    return casas;
  }
  function padraoDaForma(forma, nivel, tentativa) {
    return casasDoPadrao(FORMAS[forma][nivel][tentativa - 1]);
  }
  function padraoDeTreino(vez) {
    return casasDoPadrao(FORMAS.treino[vez % FORMAS.treino.length]);
  }
  function outraForma(forma) { return forma === 'A' ? 'B' : 'A'; }

  // Compara resposta e padrão. A resposta é livre: pode ter casas a menos ou a mais.
  function corrigir(alvo, resposta) {
    var acertos = [], enganos = [], omitidas = [];
    resposta.forEach(function (c) { (alvo.indexOf(c) >= 0 ? acertos : enganos).push(c); });
    alvo.forEach(function (c) { if (resposta.indexOf(c) < 0) omitidas.push(c); });
    return {
      acertos: acertos, enganos: enganos, omitidas: omitidas,
      correta: enganos.length === 0 && omitidas.length === 0
    };
  }

  // Regra de progressão: três padrões por nível; avança com pelo menos um
  // reproduzido sem erro; encerra quando nenhum é reproduzido ou ao fim do último nível.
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
  //   amplitude: número de casas do padrão mais complexo reproduzido sem erro
  //     (pontuação convencional do procedimento);
  //   mediaUltimosTres: média do número de casas dos três últimos padrões
  //     reproduzidos sem erro (medida mais sensível, usada no artigo em
  //     contexto experimental); null com menos de três padrões corretos.
  function resumir(tentativas) {
    var amplitude = 0, corretas = 0, casasCertas = 0, casasAlvo = 0, casasEngano = 0, tempo = 0;
    var niveisCorretos = [], porNivel = [], doNivel = null;
    tentativas.forEach(function (t) {
      if (t.correta) { corretas++; niveisCorretos.push(t.nivel); if (t.nivel > amplitude) amplitude = t.nivel; }
      casasCertas += t.acertos.length;
      casasAlvo += t.alvo.length;
      casasEngano += t.enganos.length;
      tempo += t.tempoMs;
      if (!doNivel || doNivel.nivel !== t.nivel) { doNivel = { nivel: t.nivel, corretas: 0, tentativas: [] }; porNivel.push(doNivel); }
      doNivel.tentativas.push(t);
      if (t.correta) doNivel.corretas++;
    });
    var ultimos = niveisCorretos.slice(-3);
    return {
      amplitude: amplitude,
      mediaUltimosTres: ultimos.length === 3 ? (ultimos[0] + ultimos[1] + ultimos[2]) / 3 : null,
      corretas: corretas,
      total: tentativas.length,
      casasCertas: casasCertas,
      casasAlvo: casasAlvo,
      casasEngano: casasEngano,
      tempoMedioMs: tentativas.length ? tempo / tentativas.length : 0,
      porNivel: porNivel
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
  function maisUm(lista) { return lista.map(function (c) { return c + 1; }).join(' '); }

  // Uma linha por tentativa. As casas são numeradas a partir de 1, na ordem de leitura da grade.
  function paraCsv(tentativas, sessao) {
    var s = sessao || {};
    var linhas = ['id;forma;codigo;idade;anos_estudo;ordem;nivel;tentativa;padrao;resposta;casas_certas;casas_por_engano;casas_omitidas;correta;casa_px;exposicao_ms;tempo_resposta_ms'];
    tentativas.forEach(function (t, i) {
      linhas.push([
        s.id || '', s.forma || '', s.codigo || '', vazioSeNulo(s.idade), vazioSeNulo(s.anosEstudo),
        i + 1, t.nivel, t.tentativa, maisUm(t.alvo), maisUm(t.resposta),
        t.acertos.length, t.enganos.length, t.omitidas.length, t.correta ? 1 : 0,
        t.casaPx, Math.round(t.exposicaoMs), Math.round(t.tempoMs)
      ].join(';'));
    });
    return linhas.join('\r\n') + '\r\n';
  }

  // Conteúdo enviado à planilha. Os índices das casas seguem base zero;
  // o script da planilha confere a sequência e recalcula os indicadores.
  function montarEnvio(sessao, tentativas) {
    return {
      id: sessao.id,
      versao: VERSAO,
      forma: sessao.forma,
      visita: sessao.visita,
      iniciado_em: sessao.iniciadoEm,
      codigo: sessao.codigo || '',
      idade: sessao.idade == null ? null : sessao.idade,
      anos_estudo: sessao.anosEstudo == null ? null : sessao.anosEstudo,
      ordem_na_visita: sessao.ordem,
      interrupcoes: sessao.interrupcoes,
      tela_largura: sessao.telaLargura,
      tela_altura: sessao.telaAltura,
      modo_resposta: sessao.modoResposta || '',
      tentativas: tentativas.map(function (t) {
        return {
          nivel: t.nivel, tentativa: t.tentativa,
          padrao: t.alvo, resposta: t.resposta, casa_px: t.casaPx,
          exposicao_ms: Math.round(t.exposicaoMs), tempo_ms: Math.round(t.tempoMs)
        };
      })
    };
  }

  var logica = {
    VERSAO: VERSAO, NIVEL_INICIAL: NIVEL_INICIAL, NIVEL_FINAL: NIVEL_FINAL,
    TENTATIVAS_POR_NIVEL: TENTATIVAS_POR_NIVEL, NIVEL_DO_TREINO: NIVEL_DO_TREINO,
    gradePara: gradePara, casasDoPadrao: casasDoPadrao, padraoDaForma: padraoDaForma,
    padraoDeTreino: padraoDeTreino, outraForma: outraForma, corrigir: corrigir,
    estadoInicial: estadoInicial, proximoEstado: proximoEstado,
    resumir: resumir, validarIdentificacao: validarIdentificacao,
    paraCsv: paraCsv, montarEnvio: montarEnvio
  };
  if (EM_NODE) module.exports = logica;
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
    var btnOutraForma = document.getElementById('btn-outra-forma');

    function novoId() {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
      var s = '';
      for (var i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
      return s;
    }

    // A primeira forma é sorteada, ou fixada pelo endereço (teste.html?forma=A).
    // A aplicação seguinte, na mesma visita, usa a outra forma.
    var formaPedida = '';
    try { formaPedida = (new URLSearchParams(window.location.search).get('forma') || '').toUpperCase(); } catch (e) { formaPedida = ''; }
    var primeiraForma = (formaPedida === 'A' || formaPedida === 'B') ? formaPedida : (Math.random() < 0.5 ? 'A' : 'B');
    var idDaVisita = novoId();  // liga as aplicações feitas sem recarregar a página; não identifica a pessoa

    var participante = { codigo: '', idade: null, anosEstudo: null, enviar: false };
    var ordemNaVisita = 0;    // quantas vezes o teste foi iniciado nesta visita
    var vezesDeTreino = 0;
    var sessao = null;        // dados da aplicação em andamento
    var estado = null;        // progressão do teste
    var tentativas = [];      // registro das tentativas pontuadas
    var atual = null;         // tentativa em andamento
    var temporizadores = [];
    var quadroPendente = null;

    function mostrar(nome) {
      Object.keys(telas).forEach(function (k) { telas[k].hidden = (k !== nome); });
      window.scrollTo(0, 0);
    }
    function agendar(fn, ms) { temporizadores.push(setTimeout(fn, ms)); }
    function noProximoQuadro(fn) {
      if (typeof window.requestAnimationFrame !== 'function') { fn(); return; }
      quadroPendente = window.requestAnimationFrame(function () { quadroPendente = null; fn(); });
    }
    function cancelarTemporizadores() {
      temporizadores.forEach(clearTimeout);
      temporizadores = [];
      if (quadroPendente !== null) { window.cancelAnimationFrame(quadroPendente); quadroPendente = null; }
    }
    function orientar(titulo, detalhe) {
      elOrientacao.innerHTML = '';
      var forte = document.createElement('strong');
      forte.textContent = titulo;
      elOrientacao.appendChild(forte);
      if (detalhe) elOrientacao.appendChild(document.createTextNode(detalhe));
    }
    function casas(n) { return n + (n === 1 ? ' casa' : ' casas'); }

    // Desenha a grade do nível. Cada casa vai para a sua linha e coluna,
    // o que permite as grades com linha ou coluna incompleta.
    function montarGrade(el, grade, interativa) {
      el.innerHTML = '';
      el.style.setProperty('--colunas', grade.colunas);
      grade.casas.forEach(function (lc, i) {
        var c = document.createElement(interativa ? 'button' : 'div');
        c.className = 'casa';
        c.style.gridRow = String(lc[0] + 1);
        c.style.gridColumn = String(lc[1] + 1);
        if (interativa) {
          c.type = 'button';
          c.disabled = true;
          c.setAttribute('aria-pressed', 'false');
          c.setAttribute('aria-label', 'Linha ' + (lc[0] + 1) + ', coluna ' + (lc[1] + 1));
          c.dataset.indice = i;
        }
        el.appendChild(c);
      });
    }

    function pausa(opcoes) {
      elPausaTitulo.textContent = opcoes.titulo;
      elPausaTexto.textContent = opcoes.texto || '';
      elPausaGrade.hidden = !opcoes.padrao;
      if (opcoes.padrao) {
        montarGrade(elPausaGrade, opcoes.padrao.grade, false);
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
      var nivel = treino ? NIVEL_DO_TREINO : estado.nivel;
      var grade = gradePara(nivel);
      var alvo = treino ? padraoDeTreino(vezesDeTreino++) : padraoDaForma(sessao.forma, nivel, estado.tentativa);
      atual = { treino: treino, nivel: nivel, grade: grade, alvo: alvo, fase: 'preparo', inicio: 0, exposicaoMs: 0, casaPx: 0 };

      // O número de casas do padrão não é informado: no procedimento original
      // a pessoa recebe só a grade vazia para marcar.
      elSituacao.textContent = treino ? 'Treino' : 'Padrão ' + (tentativas.length + 1);
      montarGrade(elGrade, grade, true);
      elGrade.classList.remove('oculta');
      btnConfirmar.disabled = true;
      orientar('Prepare-se');
      mostrar('tentativa');

      agendar(function () {
        atual.fase = 'exposicao';
        alvo.forEach(function (i) { elGrade.children[i].classList.add('cheia'); });
        atual.casaPx = Math.round(elGrade.children[0].getBoundingClientRect().width);   // lado da casa, em px de CSS
        orientar('Observe o padrão');
        // A contagem dos 3 segundos começa no quadro em que o padrão é desenhado.
        noProximoQuadro(function () {
          var mostradoEm = performance.now();
          agendar(function () {
            atual.exposicaoMs = performance.now() - mostradoEm;
            atual.fase = 'intervalo';
            alvo.forEach(function (i) { elGrade.children[i].classList.remove('cheia'); });
            elGrade.classList.add('oculta');
            orientar('Aguarde');
            agendar(function () {
              atual.fase = 'resposta';
              elGrade.classList.remove('oculta');
              Array.prototype.forEach.call(elGrade.children, function (c) { c.disabled = false; });
              atualizarResposta();
              atual.inicio = performance.now();
            }, TEMPO_INTERVALO);
          }, TEMPO_EXPOSICAO);
        });
      }, TEMPO_PREPARO);
    }

    function marcadas() {
      var lista = [];
      Array.prototype.forEach.call(elGrade.children, function (c, i) {
        if (c.getAttribute('aria-pressed') === 'true') lista.push(i);
      });
      return lista;
    }
    function atualizarResposta() {
      orientar('Marque as casas que estavam preenchidas', 'Para desmarcar, marque a casa de novo.');
      btnConfirmar.disabled = (marcadas().length === 0);
    }

    var ponteiro = '';
    elGrade.addEventListener('pointerdown', function (ev) { ponteiro = ev.pointerType || ''; });
    elGrade.addEventListener('click', function (ev) {
      var c = ev.target.closest('.casa');
      if (!c || !atual || atual.fase !== 'resposta') return;
      if (!atual.treino && sessao) {
        var modo = { touch: 'toque', mouse: 'mouse', pen: 'caneta' }[ponteiro] || 'teclado';
        sessao.modos[modo] = (sessao.modos[modo] || 0) + 1;
      }
      ponteiro = '';
      c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      atualizarResposta();
    });

    btnConfirmar.addEventListener('click', function () {
      if (!atual || atual.fase !== 'resposta') return;
      var tempoMs = performance.now() - atual.inicio;
      var resposta = marcadas();
      if (!resposta.length) return;
      var correcao = corrigir(atual.alvo, resposta);
      atual.fase = 'fim';

      if (atual.treino) {
        pausa({
          titulo: correcao.correta ? 'Treino correto' : 'Treino com erro',
          texto: correcao.correta
            ? 'Você reproduziu o padrão. No teste, os padrões crescem a cada nível e a página não informa se a resposta está certa.'
            : 'Você marcou ' + correcao.acertos.length + ' de ' + casas(atual.nivel) + ' do padrão' +
              (correcao.enganos.length ? ' e ' + casas(correcao.enganos.length) + ' fora dele' : '') + '. O padrão era este:',
          padrao: correcao.correta ? null : { grade: atual.grade, alvo: atual.alvo },
          principal: { rotulo: 'Começar o teste', acao: comecarTeste },
          secundario: { rotulo: 'Repetir o treino', acao: function () { iniciarTentativa(true); } }
        });
        return;
      }

      tentativas.push({
        nivel: atual.nivel, tentativa: estado.tentativa, grade: atual.grade,
        alvo: atual.alvo, resposta: resposta,
        acertos: correcao.acertos, enganos: correcao.enganos, omitidas: correcao.omitidas,
        correta: correcao.correta, tempoMs: tempoMs, exposicaoMs: atual.exposicaoMs, casaPx: atual.casaPx
      });
      estado = proximoEstado(estado, correcao.correta);
      if (estado.fim) { mostrarResultado(); return; }
      pausa({
        titulo: 'Resposta registrada',
        texto: 'A seguir: padrão ' + (tentativas.length + 1) + '.',
        principal: { rotulo: 'Mostrar o próximo padrão', acao: function () { iniciarTentativa(false); } }
      });
    });

    // Se a página sair da tela antes da resposta, a tentativa é reapresentada.
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden || !atual) return;
      if (atual.fase !== 'preparo' && atual.fase !== 'exposicao' && atual.fase !== 'intervalo') return;
      cancelarTemporizadores();
      var treino = atual.treino;
      atual.fase = 'fim';
      if (!treino && sessao) sessao.interrupcoes++;
      pausa({
        titulo: 'Tentativa interrompida',
        texto: 'A página saiu da tela antes da resposta. O padrão será apresentado de novo, e a interrupção fica anotada no resultado.',
        principal: { rotulo: 'Reapresentar o padrão', acao: function () { iniciarTentativa(treino); } }
      });
    });

    function comecarTeste() {
      ordemNaVisita++;
      sessao = {
        id: novoId(),
        visita: idDaVisita,
        forma: ordemNaVisita % 2 === 1 ? primeiraForma : outraForma(primeiraForma),
        iniciadoEm: new Date().toISOString(),
        codigo: participante.codigo, idade: participante.idade, anosEstudo: participante.anosEstudo,
        ordem: ordemNaVisita,
        interrupcoes: 0,
        telaLargura: window.screen ? window.screen.width : 0,
        telaAltura: window.screen ? window.screen.height : 0,
        modos: {},          // quantas marcações por toque, mouse, caneta ou teclado
        modoResposta: ''
      };
      estado = estadoInicial();
      tentativas = [];
      iniciarTentativa(false);
    }

    // ---------------- Resultado ----------------
    function numero(v, casasDecimais) {
      return v.toLocaleString('pt-BR', { minimumFractionDigits: casasDecimais, maximumFractionDigits: casasDecimais });
    }
    function texto(id, valor) { document.getElementById(id).textContent = valor; }

    // Miniatura da tentativa: padrão e resposta na mesma grade.
    function miniatura(t) {
      var classe = {};
      t.acertos.forEach(function (i) { classe[i] = 'a'; });
      t.omitidas.forEach(function (i) { classe[i] = 'o'; });
      t.enganos.forEach(function (i) { classe[i] = 'e'; });
      var el = document.createElement('span');
      el.className = 'mini';
      el.style.setProperty('--colunas', t.grade.colunas);
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', t.correta
        ? 'Padrão de ' + casas(t.nivel) + ' reproduzido sem erro'
        : 'Padrão de ' + casas(t.nivel) + ': ' + t.acertos.length + ' marcadas, ' + t.omitidas.length + ' omitidas, ' + t.enganos.length + ' marcadas fora do padrão');
      t.grade.casas.forEach(function (lc, i) {
        var c = document.createElement('i');
        if (classe[i]) c.className = classe[i];
        c.style.gridRow = String(lc[0] + 1);
        c.style.gridColumn = String(lc[1] + 1);
        el.appendChild(c);
      });
      return el;
    }

    function mostrarResultado() {
      var r = resumir(tentativas);
      var usados = Object.keys(sessao.modos);
      sessao.modoResposta = usados.length === 1 ? usados[0] : (usados.length ? 'misto' : '');
      texto('res-amplitude', r.amplitude ? casas(r.amplitude) : 'nenhum padrão reproduzido');
      texto('res-media3', r.mediaUltimosTres === null ? 'não calculada' : numero(r.mediaUltimosTres, 1));
      texto('res-corretas', r.corretas + ' de ' + r.total);
      texto('res-casas', r.casasCertas + ' de ' + r.casasAlvo);
      texto('res-enganos', String(r.casasEngano));
      texto('res-tempo', numero(r.tempoMedioMs / 1000, 1) + ' s');
      texto('res-versao', VERSAO);

      // Ficha: só os campos informados.
      var ficha = [
        ['Data', new Date(sessao.iniciadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })],
        ['Forma', sessao.forma]
      ];
      if (sessao.codigo) ficha.push(['Código', sessao.codigo]);
      if (sessao.idade !== null) ficha.push(['Idade', sessao.idade + ' anos']);
      if (sessao.anosEstudo !== null) ficha.push(['Anos de estudo', String(sessao.anosEstudo)]);
      ficha.push(['Aplicação', sessao.ordem + 'ª nesta visita' + (sessao.interrupcoes ? ', ' + sessao.interrupcoes + ' padrão(ões) reapresentado(s)' : '')]);
      ficha.push(['Tela e resposta', sessao.telaLargura + ' por ' + sessao.telaAltura + (sessao.modoResposta ? ', resposta por ' + sessao.modoResposta : '')]);
      var elFicha = document.getElementById('ficha');
      elFicha.innerHTML = '';
      ficha.forEach(function (par) {
        var bloco = document.createElement('div');
        var dt = document.createElement('dt'); dt.textContent = par[0];
        var dd = document.createElement('dd'); dd.textContent = par[1];
        bloco.appendChild(dt); bloco.appendChild(dd);
        elFicha.appendChild(bloco);
      });

      // Registro: uma linha por nível, três padrões lado a lado.
      var corpo = document.getElementById('registro-corpo');
      corpo.innerHTML = '';
      r.porNivel.forEach(function (n) {
        var tr = document.createElement('tr');
        var th = document.createElement('th');
        th.scope = 'row';
        th.textContent = String(n.nivel);
        tr.appendChild(th);
        n.tentativas.forEach(function (t) {
          var td = document.createElement('td');
          td.appendChild(miniatura(t));
          var legenda = document.createElement('span');
          legenda.className = 'mini-legenda' + (t.correta ? '' : ' mini-legenda--erro');
          legenda.textContent = (t.correta ? 'certo' : 'erro');
          var tempo = document.createElement('span');
          tempo.className = 'mini-tempo';
          tempo.textContent = numero(t.tempoMs / 1000, 1) + ' s';
          td.appendChild(legenda);
          td.appendChild(tempo);
          tr.appendChild(td);
        });
        var tdTotal = document.createElement('td');
        tdTotal.textContent = n.corretas + ' de ' + n.tentativas.length;
        tr.appendChild(tdTotal);
        corpo.appendChild(tr);
      });

      btnOutraForma.textContent = 'Fazer a forma ' + outraForma(sessao.forma);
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
    btnOutraForma.addEventListener('click', comecarTeste);
    document.getElementById('btn-imprimir').addEventListener('click', function () { window.print(); });
    document.getElementById('btn-csv').addEventListener('click', function () {
      var blob = new Blob(['﻿' + paraCsv(tentativas, sessao)], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'memoria-de-padroes-forma-' + sessao.forma.toLowerCase() + '.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  });
})();

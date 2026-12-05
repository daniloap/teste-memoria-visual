/* Demonstração animada da página inicial: observar, aguardar, reproduzir. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var grade = document.getElementById('demo-grade');
    var legenda = document.getElementById('demo-legenda');
    if (!grade || !legenda) return;

    var COLUNAS = 4, LINHAS = 4, CHEIAS = 7;
    grade.style.setProperty('--colunas', COLUNAS);
    for (var i = 0; i < COLUNAS * LINHAS; i++) {
      var c = document.createElement('div');
      c.className = 'casa';
      grade.appendChild(c);
    }
    var casas = grade.children;

    function sortear() {
      var indices = [];
      for (var i = 0; i < casas.length; i++) indices.push(i);
      for (var j = indices.length - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var t = indices[j]; indices[j] = indices[k]; indices[k] = t;
      }
      return indices.slice(0, CHEIAS);
    }
    function limpar() {
      for (var i = 0; i < casas.length; i++) casas[i].classList.remove('cheia');
    }

    var semMovimento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (semMovimento) {
      sortear().forEach(function (i) { casas[i].classList.add('cheia'); });
      legenda.textContent = 'Padrão de ' + CHEIAS + ' casas';
      return;
    }

    function ciclo() {
      var padrao = sortear();
      limpar();
      padrao.forEach(function (i) { casas[i].classList.add('cheia'); });
      legenda.textContent = 'Observe';
      setTimeout(function () {
        limpar();
        legenda.textContent = 'Aguarde';
        setTimeout(function () {
          legenda.textContent = 'Reproduza';
          padrao.forEach(function (i, n) {
            setTimeout(function () { casas[i].classList.add('cheia'); }, 450 * (n + 1));
          });
          setTimeout(ciclo, 450 * (CHEIAS + 1) + 1600);
        }, 1000);
      }, 3000);
    }
    ciclo();
  });
})();

/* Demonstração animada da página inicial: observar, aguardar, reproduzir. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var grade = document.getElementById('demo-grade');
    var legenda = document.getElementById('demo-legenda');
    if (!grade || !legenda) return;

    var LADO = 4, CHEIAS = 8;   // matriz 4 por 4 com metade das casas preenchidas
    grade.style.setProperty('--colunas', LADO);
    for (var i = 0; i < LADO * LADO; i++) {
      var c = document.createElement('div');
      c.className = 'casa';
      grade.appendChild(c);
    }
    var casas = grade.children;

    // Sorteia um padrão sem linha ou coluna inteira cheia ou vazia.
    function sortear() {
      for (var volta = 0; volta < 200; volta++) {
        var indices = [];
        for (var i = 0; i < casas.length; i++) indices.push(i);
        for (var j = indices.length - 1; j > 0; j--) {
          var k = Math.floor(Math.random() * (j + 1));
          var t = indices[j]; indices[j] = indices[k]; indices[k] = t;
        }
        var padrao = indices.slice(0, CHEIAS);
        var porLinha = [0, 0, 0, 0], porColuna = [0, 0, 0, 0];
        padrao.forEach(function (p) { porLinha[Math.floor(p / LADO)]++; porColuna[p % LADO]++; });
        var uniforme = porLinha.concat(porColuna).some(function (n) { return n === 0 || n === LADO; });
        if (!uniforme) return padrao;
      }
      return padrao;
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
            setTimeout(function () { casas[i].classList.add('cheia'); }, 400 * (n + 1));
          });
          setTimeout(ciclo, 400 * (CHEIAS + 1) + 1600);
        }, 1000);
      }, 3000);
    }
    ciclo();
  });
})();

/*
 * Série de grades da tarefa.
 *
 * Segue o que Della Sala et al. (1999) descrevem para o procedimento: metade
 * das casas de cada grade é preenchida, as grades vão de 2 por 2 (2 casas
 * preenchidas) a 5 por 6 (15 casas preenchidas) e cada grade tem duas casas
 * a mais que a anterior. O nível é o número de casas preenchidas.
 *
 * O artigo não traz o desenho das grades intermediárias. Nesta versão, quando
 * o total de casas não forma um retângulo, a linha ou coluna nova entra
 * pelas casas centrais e é completada no nível seguinte.
 */
(function () {
  'use strict';

  var NIVEL_INICIAL = 2;
  var NIVEL_FINAL = 15;

  // nível: [linhas, colunas, casas da moldura que ainda não existem no nível]
  var SERIE = {
    2: [2, 2, []],
    3: [2, 3, []],
    4: [2, 4, []],
    5: [3, 4, [[2, 0], [2, 3]]],
    6: [3, 4, []],
    7: [4, 4, [[3, 0], [3, 3]]],
    8: [4, 4, []],
    9: [4, 5, [[0, 4], [3, 4]]],
    10: [4, 5, []],
    11: [4, 6, [[0, 5], [3, 5]]],
    12: [4, 6, []],
    13: [5, 6, [[4, 0], [4, 1], [4, 4], [4, 5]]],
    14: [5, 6, [[4, 0], [4, 5]]],
    15: [5, 6, []]
  };

  // Devolve a grade do nível: dimensões da moldura e a lista de casas,
  // cada uma como [linha, coluna], na ordem de leitura (linha a linha).
  // O índice de uma casa nessa lista é o número usado nos registros.
  function gradePara(nivel) {
    var s = SERIE[nivel];
    if (!s) throw new Error('nível sem grade: ' + nivel);
    var casas = [];
    for (var l = 0; l < s[0]; l++) {
      for (var c = 0; c < s[1]; c++) {
        var existe = true;
        for (var k = 0; k < s[2].length; k++) {
          if (s[2][k][0] === l && s[2][k][1] === c) existe = false;
        }
        if (existe) casas.push([l, c]);
      }
    }
    return { nivel: nivel, linhas: s[0], colunas: s[1], casas: casas };
  }

  var grades = { NIVEL_INICIAL: NIVEL_INICIAL, NIVEL_FINAL: NIVEL_FINAL, gradePara: gradePara };
  if (typeof module !== 'undefined' && module.exports) module.exports = grades;
  if (typeof window !== 'undefined') window.MEMORIA_GRADES = grades;
})();

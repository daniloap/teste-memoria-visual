# Memória de padrões

Demonstração de uma tarefa de amplitude de padrões visuais. Um padrão aparece em uma grade por 3 segundos e, depois de 1 segundo, a pessoa o reproduz tocando nas casas. A quantidade de casas aumenta a cada nível.

**Página pública:** https://daniloap.github.io/teste-memoria-visual/

> Esta página é uma demonstração de um paradigma de pesquisa. Não é um teste psicológico, não tem normas e não serve para diagnóstico.

## Páginas

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Apresentação, com um exemplo animado de uma tentativa |
| `teste.html` | Instruções, treino, teste e resultado |
| `sobre.html` | O que a tarefa exige, aplicação, pontuação, limites e referências |

## Regras da tarefa

- Nível = quantidade de casas preenchidas, de 2 a 15.
- A grade cresce com o nível (de 2 por 2 até 5 por 6), com cerca de metade das casas preenchidas.
- Exposição de 3 segundos, intervalo de 1 segundo, resposta sem limite de tempo.
- Duas tentativas por nível, com padrões sorteados.
- O teste avança com pelo menos uma tentativa correta no nível e termina quando as duas têm erro.
- Amplitude = maior nível com pelo menos uma tentativa correta.

Os parâmetros ficam no início de `assets/teste.js`.

## Estrutura

```
index.html
teste.html
sobre.html
assets/
  estilo.css      folha de estilo única
  teste.js        lógica da tarefa e interface do teste
  demo.js         exemplo animado da página inicial
  fontes/         Atkinson Hyperlegible (licença SIL OFL, arquivo incluído)
```

O site é estático: HTML, CSS e JavaScript, sem etapa de compilação, sem bibliotecas e sem serviços externos. Nenhum dado é coletado ou enviado.

## Como abrir no computador

Baixe os arquivos e abra `index.html` no navegador.

## Publicação

O site é servido pelo GitHub Pages a partir da raiz do ramo `main`. Cada envio para esse ramo atualiza a página pública em cerca de um minuto.

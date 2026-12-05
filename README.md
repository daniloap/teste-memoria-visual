# Memória de padrões

Demonstração de uma tarefa de amplitude de padrões visuais. Um padrão aparece em uma grade por 3 segundos e, depois de 1 segundo, a pessoa o reproduz tocando nas casas. A quantidade de casas aumenta a cada nível.

**Página pública:** https://daniloap.github.io/teste-memoria-visual/

> Esta página é uma demonstração de um paradigma de pesquisa. Não é um teste psicológico, não tem normas e não serve para diagnóstico.

## Páginas

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Apresentação, com um exemplo animado de uma tentativa |
| `teste.html` | Instruções, identificação opcional, treino, teste e resultado |
| `sobre.html` | O que a tarefa exige, aplicação, pontuação, limites, privacidade e referências |

## Regras da tarefa

- Nível = quantidade de casas preenchidas, de 2 a 15.
- A grade cresce com o nível (de 2 por 2 até 5 por 6), com cerca de metade das casas preenchidas.
- Exposição de 3 segundos, intervalo de 1 segundo, resposta sem limite de tempo.
- Duas tentativas por nível, com padrões sorteados.
- O teste avança com pelo menos uma tentativa correta no nível e termina quando as duas têm erro.
- Amplitude = maior nível com pelo menos uma tentativa correta.

Os parâmetros ficam no início de `assets/teste.js`.

## Relatórios

- **Individual:** na tela de resultado, o botão "Imprimir ou salvar em PDF" gera a folha com data, código, idade, anos de estudo, indicadores e o registro de cada tentativa. O botão "Baixar resultados em CSV" entrega as tentativas em arquivo.
- **Do grupo:** a aba `resumo` da planilha (ver abaixo) traz a amplitude média, a distribuição e a comparação por faixa etária e por anos de estudo. O resumo considera só a primeira aplicação feita em cada aparelho.

## Coleta de dados em planilha (opcional)

Sem configuração, o site não envia nada. Para receber os resultados em uma planilha do Google:

1. Crie uma planilha nova no Google Planilhas.
2. Abra **Extensões > Apps Script**, apague o conteúdo existente e cole o arquivo [`apps-script/Codigo.gs`](apps-script/Codigo.gs).
3. Execute a função `configurar` e autorize o acesso. Ela cria as abas `aplicacoes`, `tentativas` e `resumo`.
4. Em **Implantar > Nova implantação**, escolha o tipo **App da Web**, com **Executar como: Eu** e **Quem pode acessar: Qualquer pessoa**.
5. Copie o URL do app da Web (termina em `/exec`) para o campo `endpoint` de `assets/config.js`.

Com o endereço configurado, a tela anterior ao treino mostra a opção de envio, desmarcada por padrão. Só os resultados de quem marca a opção chegam à planilha.

O que é gravado:

| Aba | Uma linha por | Colunas |
| --- | --- | --- |
| `aplicacoes` | aplicação | id, datas, código da turma, idade, anos de estudo, ordem no aparelho, amplitude, tentativas corretas e totais, casas certas e casas do padrão, tempo médio, interrupções, tamanho da tela, toque, versão |
| `tentativas` | tentativa | id, ordem, nível, tentativa, grade, padrão, resposta, casas certas, correta, tempo de resposta |

Cuidados:

- O endereço do app da Web fica visível no código do site. O script confere o formato de cada envio e recalcula os indicadores, mas não tem como comprovar a origem. Serve para ensino e demonstração; não é adequado para dados clínicos ou de pesquisa.
- Não há campo de nome. O código da turma identifica a atividade, não a pessoa.
- Depois de alterar o script, publique uma nova versão em **Implantar > Gerenciar implantações**.

## Estrutura

```
index.html
teste.html
sobre.html
assets/
  estilo.css      folha de estilo única (inclui o estilo de impressão do relatório)
  teste.js        lógica da tarefa e interface do teste
  config.js       endereço da planilha (vazio = nenhum envio)
  demo.js         exemplo animado da página inicial
  fontes/         Atkinson Hyperlegible (licença SIL OFL, arquivo incluído)
apps-script/
  Codigo.gs       script da planilha: recebe, confere, grava e resume
```

O site é estático: HTML, CSS e JavaScript, sem etapa de compilação e sem bibliotecas.

## Como abrir no computador

Baixe os arquivos e abra `index.html` no navegador.

## Publicação

O site é servido pelo GitHub Pages a partir da raiz do ramo `main`. Cada envio para esse ramo atualiza a página pública em cerca de um minuto.

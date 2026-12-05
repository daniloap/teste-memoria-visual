# Memória de padrões

Demonstração de uma tarefa de amplitude de padrões visuais. Um padrão aparece em uma matriz por 3 segundos e, depois de 1 segundo, a pessoa o reproduz tocando nas casas. A quantidade de casas aumenta a cada nível.

**Página pública:** https://daniloap.github.io/teste-memoria-visual/

> Esta página é uma demonstração de um paradigma de pesquisa. Não é um teste psicológico, não tem normas e não serve para diagnóstico.

## Procedimento

A aplicação segue o que Della Sala et al. (1999) descrevem para o Visual Patterns Test (Della Sala, Gray, Baddeley, & Wilson, 1997):

- Metade das casas da matriz é preenchida. O nível é o número de casas preenchidas, de 2 a 15.
- As matrizes vão de 2 por 2 a 5 por 6, e cada uma tem duas casas a mais que a anterior.
- Três padrões por nível, cada um visível por 3 segundos.
- A resposta é livre, em uma matriz vazia do mesmo formato.
- A aplicação termina no nível em que nenhum padrão é reproduzido sem erro.
- Amplitude = número de casas do padrão mais complexo reproduzido sem erro.
- Medida complementar: média do número de casas dos três últimos padrões reproduzidos sem erro.

O que difere do teste original:

| Aspecto | Teste original | Esta versão |
| --- | --- | --- |
| Padrões | Desenhados para dificultar a codificação verbal; estudos-piloto para igualar a memorabilidade das duas formas | Sorteados por programa, com filtros de regularidade, fixados em duas formas (A e B) sem verificação empírica |
| Matrizes intermediárias | Desenho não informado no artigo | Quando o total de casas não forma um retângulo, a linha ou a coluna nova começa pelas casas centrais |
| Apresentação e resposta | Cartões e folha de resposta | Tela, com toque ou clique |
| Intervalo | Sem intervalo programado entre o cartão e a resposta | 1 segundo sem a matriz |
| Normas | Disponíveis no manual | Não há; as do teste original não se aplicam |

Os parâmetros ficam no início de `assets/teste.js`, e a série de matrizes em `assets/grades.js`.

## Formas A e B

Os 84 padrões (14 níveis, 3 padrões, 2 formas) estão em `assets/formas.js`, gerado por `ferramentas/gerar-formas.js` com semente fixa:

```
node ferramentas/gerar-formas.js --ver
```

Filtros aplicados a partir do nível 3: nenhuma linha ou coluna toda preenchida ou toda vazia; nenhuma sequência de 4 ou mais casas iguais; nenhum padrão simétrico ou igual ao próprio negativo; padrões de um mesmo nível com número parecido de fronteiras entre casa preenchida e casa vazia, repartidos de modo equilibrado entre as formas. No nível 2 a matriz só admite seis padrões, e todos são usados.

A primeira forma é sorteada a cada visita. Para fixar a forma, use `teste.html?forma=A` ou `teste.html?forma=B`. Na mesma visita, a aplicação seguinte usa a outra forma.

## Páginas

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Apresentação, com um exemplo animado de uma tentativa |
| `teste.html` | Instruções, identificação opcional, treino, teste e resultado |
| `sobre.html` | O que a tarefa exige, origem do procedimento, diferenças, limites, privacidade e referências |

## Relatórios

- **Individual:** na tela de resultado, o botão "Imprimir ou salvar em PDF" gera uma folha com a forma, a data, os indicadores e o registro por nível, com a resposta marcada sobre cada padrão. O botão "Baixar resultados em CSV" entrega uma linha por padrão.
- **Do grupo:** a aba `resumo` da planilha (ver abaixo) descreve só o grupo que respondeu e considera a primeira aplicação de cada visita. Ela traz as estatísticas que o artigo relata para o teste original: média, mediana, desvio padrão, mínimo, máximo, quartis e percentil 5 da amplitude; correlação da amplitude com idade e com anos de estudo; amplitude por forma; correlação entre as formas para quem fez as duas na mesma visita; e a proporção de acertos de cada item.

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
| `aplicacoes` | aplicação | id, datas, código da turma, idade, anos de estudo, forma, ordem na visita, código da visita, amplitude, média dos três últimos acertos, padrões sem erro e totais, casas certas, casas do padrão, casas por engano, tempo médio, interrupções, tamanho da tela, modo de resposta (toque, mouse, caneta, teclado ou misto), versão |
| `tentativas` | padrão apresentado | id, forma, ordem, nível, tentativa, padrão, resposta, casas certas, casas por engano, casas omitidas, correta, lado da casa na tela (px), tempo de exposição medido, tempo de resposta |

As casas são numeradas a partir de 1, na ordem de leitura da matriz (linha a linha).

Cuidados:

- O endereço do app da Web fica visível no código do site. O script confere o formato e a sequência de cada envio e recalcula os indicadores, mas não tem como comprovar a origem. Serve para ensino e demonstração; não é adequado para dados clínicos ou de pesquisa.
- Não há campo de nome. O código da turma identifica a atividade, e o código da visita é aleatório.
- Depois de alterar o script, publique uma nova versão em **Implantar > Gerenciar implantações**.

## Estrutura

```
index.html
teste.html
sobre.html
assets/
  estilo.css      folha de estilo única (inclui o estilo de impressão do relatório)
  grades.js       série de matrizes, uma por nível
  formas.js       padrões das formas A e B e do treino (arquivo gerado)
  teste.js        lógica da tarefa e interface do teste
  config.js       endereço da planilha (vazio = nenhum envio)
  demo.js         exemplo animado da página inicial
  fontes/         Atkinson Hyperlegible (licença SIL OFL, arquivo incluído)
apps-script/
  Codigo.gs       script da planilha: recebe, confere, grava e resume
ferramentas/
  gerar-formas.js gera assets/formas.js
```

O site é estático: HTML, CSS e JavaScript, sem etapa de compilação e sem bibliotecas.

## Referências

- Della Sala, S., Gray, C., Baddeley, A., & Wilson, L. (1997). *The Visual Patterns Test: A new test of short-term visual recall*. Thames Valley Test Company.
- Della Sala, S., Gray, C., Baddeley, A., Allamano, N., & Wilson, L. (1999). Pattern span: A tool for unwelding visuo-spatial memory. *Neuropsychologia, 37*(10), 1189-1199. https://doi.org/10.1016/S0028-3932(98)00159-6

## Publicação

O site é servido pelo GitHub Pages a partir da raiz do ramo `main`. Cada envio para esse ramo atualiza a página pública em cerca de um minuto.

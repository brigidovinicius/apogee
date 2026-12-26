---
name: Apogee Community
description: Sistema visual publicado no site e na plataforma Apogee.
colors:
  ap-navy: "#0e2747"
  ap-brand-sky: "#b9d3ee"
  ap-canvas-light: "#f8f3e7"
  ap-canvas-dark: "#0b1b30"
  ap-surface-light: "#fffdf7"
  ap-surface-dark: "#142946"
  ap-section-light: "#eee5d0"
  ap-section-dark: "#0e2747"
  ap-text-light: "#0e2747"
  ap-text-dark: "#f8f3e7"
  ap-muted-light: "#465a70"
  ap-muted-dark: "#b0c3d8"
  ap-accent-light: "#1a3574"
  ap-accent-dark: "#b9d3ee"
  ap-on-navy: "#fffdf7"
  ap-line-light: "#ded5c3"
  ap-line-dark: "#355179"
  ap-focus-light: "#296497"
  ap-focus-dark: "#92c9ff"
  ap-secondary-light: "#46648c"
  ap-secondary-dark: "#a9c9e9"
  ap-destructive-light: "#9a2630"
  ap-destructive-dark: "#ffc0c3"
  ap-checkout-light: "#1a3574"
  ap-checkout-dark: "#f8f3e7"
typography:
  interface-title:
    fontFamily: "Inter, Arial, sans-serif"
    fontWeight: 570
    letterSpacing: "-.044em"
  body:
    fontFamily: "Inter, Arial, sans-serif"
  signature:
    fontFamily: "Apogee Didot, Georgia, serif"
    fontWeight: 400
    letterSpacing: "-.054em"
rounded:
  control: ".8125rem"
  card: "1.125rem"
  panel: "1.375rem"
spacing:
  control-gap: ".625rem"
components:
  button-primary:
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: ".625rem 1rem"
  button-secondary:
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: ".625rem 1rem"
  button-destructive:
    rounded: "{rounded.control}"
    height: "2.75rem"
    padding: ".625rem 1rem"
  button-checkout:
    rounded: "{rounded.control}"
    height: "3.375rem"
    padding: ".875rem 1.25rem"
  card:
    rounded: "{rounded.card}"
  panel:
    rounded: "{rounded.panel}"
---

# Design System: Apogee Community

## Overview

A identidade combina estrela, azul-marinho, azul-claro e a assinatura “Building the future.”. Na Home, a composição editorial dá espaço ao enunciado e à estrela. Na plataforma, o mesmo vocabulário de marca acompanha busca, filtros, ações e estados de uso recorrente. A galeria, os eventos e a área editorial têm necessidades próprias de composição.

A folha `apogee.css` é a fonte dos tokens de execução. Os valores acima documentam papéis do CSS em uso. O [guia de governança](docs/design/governanca.md) descreve como alterar tokens e validar os resultados. O [arquivo complementar do Impeccable](.impeccable/design.json) guarda exemplos representativos, movimento, sombras e breakpoints. Consulte [a folha de tokens e papéis](make-it-fly-current/public/design-system/apogee.css), [a camada de integração](make-it-fly-current/public/design-system/interface.css) e [o guia visual existente](make-it-fly-current/docs/sistema-visual.md), que também aponta para as bibliotecas Figma.

## Colors

- Marinho e azul-claro ancoram a identificação da Apogee. O sistema usa papéis semânticos para fundo, seção tonal, superfície, texto, texto auxiliar, borda, foco e ação. A folha compartilhada resolve as variantes claro e escuro via `light-dark()` e `color-scheme`.
- A ação principal e a compra usam azul sobre bege ou bege sobre azul. O botão de compra identifica o compromisso no próprio rótulo. Todo botão deve ter preenchimento distinto da superfície imediatamente atrás dele, inclusive dentro de cartões e nos estados de foco, seleção e interação. O contorno sozinho não basta. Usar azul médio sobre fundos claros e azul-claro sobre fundos escuros nas ações secundárias. Verificar contraste mínimo de 3 para 1 entre botão e superfície e de 4,5 para 1 entre rótulo e preenchimento. Estados de alerta, validação, prazo e confirmação têm cores funcionais. Preserve também o rótulo e o feedback do estado.
- Na Home, tokens `--journal-*` dão ritmo às superfícies editoriais. Leia os estilos computados ao comparar componentes que recebem regras da folha compartilhada e de CSS Modules.

## Typography

- Inter local serve à interface, aos rótulos e ao texto. O H1 da Home usa Inter, é fluido e limita o comprimento da linha. A escala da abertura muda em 820 px para acomodar a proposta, as ações e a prova do Radar em telas estreitas.
- O guia isolado de primeiro deploy usa Public Sans na leitura e Apogee Editorial, um recorte latino da GFS Didot, no título.
- GFS Didot local dá forma à assinatura visual. Instrument Serif aparece em composições editoriais da Comunidade. DM Mono e Noto Sans Mono estão disponíveis no layout para usos específicos como metadados.
- Siga a hierarquia semântica de cabeçalhos independentemente do tamanho visual. Mantenha rótulos de controles legíveis e sem truncar as condições relevantes.

## Layout

- A Home usa uma coluna central de até 1320 px. A abertura alterna de duas colunas para uma em 820 px, com o texto antes do astro na ordem do documento. A prova do Radar vem logo abaixo da abertura.
- A plataforma organiza páginas em cabeçalho, navegação de área, ações e conteúdo. As rotas de aquisição, catálogo, leitura e galeria usam densidades diferentes conforme a tarefa.
- [O mapa de escopos](make-it-fly-current/components/site/design-scope.mjs) isola `/comunidade`, `/gravacao`, `/evento-openai` e `/makeitfly` da camada global conforme o contrato atual. As rotas podem carregar estilos próprios. Revise os limites antes de estender uma regra compartilhada.

## Elevation & Depth

- A implementação usa borda fina, realce interno superior e sombra leve em superfícies compartilhadas. `data-ap-panel` acrescenta translucidez e blur de 18 px às sobreposições, com superfície opaca sob preferência de transparência reduzida.
- A assinatura usa azul-claro sólido sobre marinho e acompanha o movimento da cena. A luz permanece na estrela e nas mãos. A faixa de apoiadores apresenta os dois logos estáticos e com nomes acessíveis.

## Shapes

- Use os três raios de controle, card e painel conforme a função já definida na folha compartilhada. Filtros compactos aparecem como pílulas. Algumas rotas editoriais mantêm formas próprias.
- Os controles compartilhados usam `--ap-control-height`, `--ap-control-gap` e `--ap-control-padding`. A altura de 44 px é a referência interna de conforto. Preserve foco visível, estados pressionados e espaço para rótulos em telas estreitas.

## Components

| Papel | Contrato atual |
| --- | --- |
| Ação | `data-ap-button="primary"`, `"secondary"`, `"checkout"` ou `"destructive"` no link ou botão que executa a interação. |
| Expansor | `summary data-ap-disclosure` dentro de `details`. |
| Filtro | `data-ap-chip` com estado `aria-pressed` quando o controle é alternável. |
| Superfície | `data-ap-section`, `data-ap-section="tonal"`, `data-ap-card` e `data-ap-panel` para seus papéis próprios. |
| Título e assinatura | `data-ap-title` para títulos de interface. `data-ap-signature` no ativo tipográfico da marca. |
| Ícone e ilustração | `AreaIcon` para localizar seções quando o ícone ajuda. `ProductMark` e `PartnerMark` para identificar origens. Use ativos oficiais para a estrela e o logotipo. |
| Movimento | `data-ap-reveal` para entrada breve do título com o texto legível desde o início. Preserve feedback de foco, ação, sucesso e falha. |

## Do's and Don'ts

- Preserve a identidade oficial e construa hierarquia com texto, espaço e rótulos que indiquem o destino. Reserve a ênfase visual para informações e ações prioritárias.
- Prefira linhas e divisórias quando a tarefa for percorrer opções. Use cards, ilustrações e elevação onde ajudam a agrupar conteúdo ou identificar uma ação.
- Evite gradientes genéricos, efeitos de vidro recorrentes, bordas arredondadas indiscriminadas e ícones decorativos em títulos. A assinatura e os acentos de campanha seguem sua composição local.
- Ao mudar seleção, foco, movimento ou superfície, verifique claro, escuro, teclado, telas estreitas e os estados pertinentes. Consulte [a auditoria de 30/11/2026](docs/design/auditoria-impeccable-2026-11-30.md) para a direção criativa ainda em aprovação.

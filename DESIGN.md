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
  ap-muted-light: "#42536c"
  ap-muted-dark: "#bdcde0"
  ap-cobalt: "#303cee"
  ap-ultramarine: "#2337ca"
  ap-accent-light: "#2238ce"
  ap-accent-dark: "#b9d3ee"
  ap-on-navy: "#fffdf7"
  ap-line-light: "#ded5c3"
  ap-line-dark: "#355179"
  ap-focus-light: "#2238ce"
  ap-focus-dark: "#b9d3ee"
  ap-secondary-light: "#cfe1f4"
  ap-secondary-dark: "#243f69"
  ap-secondary-contrast-light: "#435cae"
  ap-secondary-contrast-dark: "#b9d3ee"
  ap-destructive-light: "#ac2724"
  ap-destructive-dark: "#ff7463"
  ap-checkout-light: "#007a45"
  ap-checkout-dark: "#47e58b"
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
  action: ".8125rem"
  card: "1.125rem"
  panel: "1.375rem"
spacing:
  control-gap: ".625rem"
components:
  button-primary:
    rounded: "{rounded.action}"
    height: "2.875rem"
    padding: ".625rem 1rem"
  button-secondary:
    rounded: "{rounded.action}"
    height: "2.875rem"
    padding: ".625rem 1rem"
  button-destructive:
    rounded: "{rounded.action}"
    height: "2.875rem"
    padding: ".625rem 1rem"
  button-checkout:
    rounded: "{rounded.action}"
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
- O modelo C usa a mesma geometria na loja, nos conteúdos públicos e nos painéis. A ação principal é cobalto sobre fundo claro e bege sobre fundo escuro. A secundária tem preenchimento azul e uma borda contrastante. Sobre fotos, o contorno externo também separa o botão da imagem. O modo de contraste aumentado mantém os preenchimentos reforçados.
- Reserve o verde para comprar ou assinar, o vermelho para ações destrutivas e o azul ou bege para ações principais. Os botões secundários, filtros, ícones e expansores usam tons de azul. Em todos os temas, verifique contraste mínimo de 3 para 1 entre a borda ou preenchimento e a superfície, e de 4,5 para 1 entre texto e preenchimento. Mantenha o preenchimento sólido. A variante de alto contraste reforça o azul sobre as superfícies claras. Teste foco, seleção, pressão, espera e indisponibilidade nos dois temas.
- Na Home, tokens `--journal-*` dão ritmo às superfícies editoriais. Leia os estilos computados ao comparar componentes que recebem regras da folha compartilhada e de CSS Modules.

## Typography

- Inter local serve à interface, aos rótulos e ao texto. O H1 da Home usa Inter, é fluido e limita o comprimento da linha. A escala da abertura muda em 820 px para acomodar a proposta, as ações e a prova do Radar em telas estreitas.
- O guia isolado de primeiro deploy usa Public Sans na leitura e Apogee Editorial, um recorte latino da GFS Didot, no título.
- GFS Didot local dá forma à assinatura visual. Na Home, a Pinyon Script destaca “cria” e o nome Out of Office. Instrument Serif aparece em composições editoriais da Comunidade. DM Mono e Noto Sans Mono estão disponíveis no layout para usos específicos como metadados.
- Siga a hierarquia semântica de cabeçalhos independentemente do tamanho visual. Mantenha rótulos de controles legíveis e sem truncar as condições relevantes.

## Layout

- A Home usa uma coluna central de até 1320 px. A abertura alterna de duas colunas para uma em 820 px, com o texto antes do astro na ordem do documento. A prova do Radar vem logo abaixo da abertura.
- A plataforma organiza páginas em cabeçalho, navegação de área, ações e conteúdo. As rotas de aquisição, catálogo, leitura e galeria usam densidades diferentes conforme a tarefa.
- [O mapa de escopos](make-it-fly-current/components/site/design-scope.mjs) isola `/comunidade`, `/gravacao`, `/evento-openai` e `/makeitfly` da camada global conforme o contrato atual. As rotas podem carregar estilos próprios. Revise os limites antes de estender uma regra compartilhada.

## Elevation & Depth

- Cards mantêm borda fina, realce interno superior e sombra leve. Painéis no fluxo mantêm a profundidade da seção.
- Janelas e menus flutuantes usam o Liquid Glass de Apogee. O material combina reflexos na borda, um fundo translúcido com desfoque de 24 px e contraste em azul e bege. Com alto contraste, transparência reduzida ou sem suporte a desfoque, a superfície fica opaca.
- Na Home, a assinatura acompanha a cena e usa texto claro sobre o mesmo ultramarino dos pixels e da seção de entregáveis. A luz permanece na estrela e nas mãos. A faixa de apoiadores apresenta os dois logos estáticos e com nomes acessíveis.

## Shapes

- Use os três raios de controle, card e painel conforme a função já definida na folha compartilhada. Filtros compactos usam o mesmo raio das ações. Algumas rotas editoriais mantêm formas próprias.
- Os controles compartilhados usam `--ap-control-height`, `--ap-control-gap` e `--ap-control-padding`. Use 46 px com texto de 14 px ou 54 px com texto de 16 px como mínimos de referência. Use o raio de ação para botões e mantenha o raio de controle nos campos. Preserve foco visível, estados pressionados e espaço para rótulos em telas estreitas.

## Components

| Papel | Contrato atual |
| --- | --- |
| Ação | `data-ap-button="primary"`, `"secondary"`, `"checkout"` ou `"destructive"` no link ou botão que executa a interação. |
| Expansor | `summary data-ap-disclosure` dentro de `details`. |
| Filtro | `data-ap-chip` com estado `aria-pressed` quando o controle é alternável. |
| Janela | `GlassDialog` para detalhes, fotos e formulários. `ConfirmAction` para confirmar uma ação destrutiva. O vermelho fecha, o amarelo minimiza e o verde alterna o tamanho. |
| Menu flutuante | `data-ap-popup="menu"` no painel que abre. O menu mantém a navegação nativa. |
| Superfície | `data-ap-section`, `data-ap-section="tonal"`, `data-ap-card` e `data-ap-panel` para seus papéis próprios. |
| Título e assinatura | `data-ap-title` para títulos de interface. `data-ap-signature` no ativo tipográfico da marca. |
| Ícone e ilustração | `AreaIcon` para localizar seções quando o ícone ajuda. `ProductMark` e `PartnerMark` para identificar origens. Use ativos oficiais para a estrela e o logotipo. |
| Movimento | `data-ap-reveal` para entrada breve do título com o texto legível desde o início. Preserve feedback de foco, ação, sucesso e falha. |

## Do's and Don'ts

- Preserve a identidade oficial e construa hierarquia com texto, espaço e rótulos que indiquem o destino. Reserve a ênfase visual para informações e ações prioritárias.
- Prefira linhas e divisórias quando a tarefa for percorrer opções. Use cards, ilustrações e elevação onde ajudam a agrupar conteúdo ou identificar uma ação.
- Evite gradientes genéricos, efeitos de vidro recorrentes, bordas arredondadas indiscriminadas e ícones decorativos em títulos. A assinatura e os acentos de campanha seguem sua composição local.
- Ao mudar seleção, foco, movimento ou superfície, verifique claro, escuro, teclado, telas estreitas e os estados pertinentes. Consulte [a auditoria de 30/11/2026](docs/design/auditoria-impeccable-2026-11-30.md) para a direção criativa ainda em aprovação.

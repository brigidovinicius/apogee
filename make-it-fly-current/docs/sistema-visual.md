# Sistema visual da Apogee

O contrato de tokens, as checagens e a checklist de revisão estão na [governança de design](../../docs/design/governanca.md).

A interface do site e da plataforma compartilha a folha `public/design-system/apogee.css`, carregada pelo contêiner de interface da rota. Use os atributos abaixo no elemento semântico que já executa a ação. O mesmo botão pode ser um link de navegação ou um botão de formulário.

| Elemento | Contrato |
| --- | --- |
| Ação principal | `data-ap-button="primary"`. Azul com rótulo claro sobre bege ou bege com rótulo marinho sobre azul. |
| Ação de compra | `data-ap-button="checkout"`. Azul sólido sobre bege ou bege sobre azul, resposta ao pressionar, foco visível e animação desativada quando o usuário prefere movimento reduzido. |
| Ação secundária | `data-ap-button="secondary"`. Azul médio com texto claro sobre fundos claros ou azul-claro com texto marinho sobre fundos escuros. |
| Ação destrutiva | `data-ap-button="destructive"`. Preenchimento de alerta com rótulo contrastante. Use ao excluir dados ou remover algo de forma definitiva. |
| Ações em cards | `data-ap-card-actions` no grupo final. Em cards de uma mesma grade, alinhe os cabeçalhos e os grupos de ações às linhas compartilhadas e deixe o conteúdo expandir. |
| Filtro | `data-ap-chip`. O controle define seu estado com `aria-pressed`. |
| Card e painel | `data-ap-card` para conteúdo. `data-ap-panel` para uma superfície sobreposta, como menu ou filtros. |
| Seção | `data-ap-section` para a superfície principal ou `data-ap-section="tonal"` para a alternada. Preserve o grid, a ordem e os pontos de quebra da página. |
| Título | `data-ap-title` para títulos de interface. Inter local, peso intermediário e espaçamento óptico. Preserve a hierarquia de cabeçalhos. |
| Assinatura | `data-ap-signature` no elemento existente de “Building the future.”. GFS Didot local e azul-claro sólido (`--ap-brand-sky`) sobre a faixa marinho. A quebra de linha pertence à composição editorial. |
| Navegação | Use `<AreaIcon area="radar" />` em menus quando ajudar a localizar uma seção. O rótulo textual identifica o destino. |
| Abertura do Radar | `data-ap-radar-hero` usa a antena do card Radar. Use a antena como ilustração apenas quando fizer parte da abertura. |
| Benefícios | `data-ap-benefits` identifica o catálogo público, a área de membros ou o detalhe da oferta. Os catálogos compartilham a carteira 3D no cabeçalho, os controles de busca e as cores de texto do Radar. As marcas dos parceiros mantêm seu fundo de origem. |
| Caixa de Ferramentas | `data-ap-toolbox-studio="editorial"` e `"catalogue"` aplicam o mesmo estojo aberto à seção da Comunidade e ao cabeçalho de membros. A busca, as categorias e os links usam os tokens de foco, texto e ação do Radar. |
| Eventos em destaque da home | Os cards do carrossel usam o papel branco e a paleta editorial original da home nos dois temas. |
| Marca de produto | Use `ProductMark` dentro do título da ficha. O catálogo da Caixa usa `toolBrand` para identificar o produto pelo destino oficial. As marcas e suas origens ficam em `content/tool-brands.json`; marcas de parceiros e integrações reutilizam a arte já aprovada. Em Benefícios, `PartnerMark` usa a marca do parceiro. Sem arte cadastrada, a interface consulta o ícone do domínio oficial pelo serviço de imagens da Apogee. O catálogo e os salvos usam a mesma marca. Quando a origem não identifica o produto ou a imagem falha, as iniciais identificam o item. |
| Movimento | `data-ap-reveal` no título de uma seção para deslocamento de até 10 px durante a entrada no viewport. O conteúdo já começa legível. |

## Botões em todas as áreas

Adaptação das diretrizes da Apple sobre [botões](https://developer.apple.com/design/human-interface-guidelines/buttons) e [acessibilidade](https://developer.apple.com/design/human-interface-guidelines/accessibility) para a web. Use o mesmo papel para uma ação antes e depois do login, inclusive na administração. Defina uma ação principal por decisão, com verbo e objeto. Dê às alternativas o mesmo tamanho e diferencie a prioridade pela cor. Mantenha aceitar e recusar equivalentes nos pedidos de consentimento.

Use alvo mínimo de 44 × 44 px CSS, texto de 0,875 rem com peso 600, raio de 0,8125 rem, espaçamento de 0,625 rem e quebra de linha sem cortar o rótulo. Use `data-ap-size="large"` no grupo de planos para manter as duas opções com altura mínima de 54 px e texto de 1 rem. Use `data-ap-icon-only` junto com o papel e o nome acessível nos controles com apenas um ícone. Confira foco, pressão, seleção, indisponibilidade, espera e movimento reduzido.

A estrela entre as mãos é parte da ilustração interativa. Preserve a silhueta oficial, sem disco, contorno circular ou fundo de botão. A área transparente de toque continua acessível pelo teclado com foco visível.

## Contraste dos botões

Todo botão precisa de preenchimento diferente do fundo imediatamente atrás dele. Aplique essa regra a ações principais e secundárias, filtros, botões de ícone e controles de detalhes. Em ambos os temas, confira pelo menos 3 para 1 entre preenchimento e superfície e 4,5 para 1 entre rótulo e preenchimento. Repita com foco, cursor sobre o controle, seleção e pressão.

Use os pares de cores do mesmo papel de ação. Em uma seção que permanece marinho, declare `color-scheme: dark` nessa superfície. Em um cartão sempre claro, use `color-scheme: light`. Limite estilos de links de texto com `a:not(:where([data-ap-button], [data-ap-chip]))` para preservar as cores das ações.

O teste `tests/action-contrast.test.mjs` verifica as combinações padrão. Meça também o componente renderizado dentro do cartão ou painel real. Verifique visualmente fotos e degradês em toda a área que o botão ocupa.

## Regras globais de hierarquia e ícones

Use texto como padrão em títulos, cartões, listas, metadados, links secundários e rodapés. As folhas compartilhadas não acrescentam ícones herdados aos títulos. Para um conjunto de destinos, prefira linhas com divisórias e indicação clara de link. Dê destaque a uma ação principal por tela. Na escolha de planos, apresente uma ação por opção. Use a mesma altura para opções lado a lado, diferenciando-as pela aparência. Em catálogos, use ações secundárias nos cards repetidos e destaque a ação principal na busca ou na ficha do item. [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/buttons).

Use ícones explícitos em menus e controles de busca, filtros, carrosséis e estados quando esclarecem a função. Todo botão composto apenas por um ícone precisa de nome acessível. Reserve ilustrações para aberturas estratégicas, para os cards expandidos de “O que você recebe” e para a grade de recursos da Home e de “Minha comunidade”. Marcas oficiais identificam a Apogee, ferramentas e parceiros. No rodapé, a única imagem é o logo oficial da Apogee com estrela.

Referência: [hierarquia e agrupamento no Astryx](https://astryx.atmeta.com/docs/layout-structure).

## Texto sobre fundos de marca

A assinatura usa a cor do texto diretamente. Preserve a forma da letra com preenchimento sólido nos dois temas e mantenha os efeitos de luz na ilustração.

```tsx
<span data-ap-signature="" lang="en">Building<br />the future</span>
```

A abertura comercial usa cobalto sobre painel claro. O cartão lunar usa bege e azul-claro no fundo escuro. O [guia de primeiro deploy](../../docs/design/tipografia-2026-12-21.md) leva as suas fontes no próprio documento, sem depender de uma conexão externa.

## Temas, luz e estados

Use os tokens `--ap-canvas`, `--ap-section`, `--ap-surface`, `--ap-text`, `--ap-muted`, `--ap-line` e `--ap-accent` para novas superfícies. As famílias de botão e card usam os preenchimentos, bordas e sombras da mesma folha. No contêiner `data-ap-interface`, `data-ap-theme="sistema"` segue a preferência do dispositivo. Os valores `claro` e `escuro` permitem escolha explícita. Cores funcionais de erro, aprovação, prazos e alertas continuam ligadas a seus estados.

A área interativa dos botões tem pelo menos 44 × 44 px. A ação pressionada, o foco de teclado e o estado de seleção têm tratamentos próprios. Reserve superfícies translúcidas aos painéis e mantenha os botões preenchidos. Campos de leitura longa usam superfícies contínuas. Movimento reduzido desliga as animações do sistema. A faixa “Energizados por” mantém o deslocamento contínuo em velocidade mais baixa. Transparência reduzida torna os painéis opacos.

Nos contornos claros sobre superfícies escuras do Radar, da área restrita e da integração MCP, use `--apogee-focus-ring` como cor. Controles que acompanham o tema mantêm o token `--ap-focus`.

A [biblioteca de ícones de área no Figma](https://www.figma.com/design/SKTQ8K0Lr0OMGn0YeXcNX6/?node-id=34-2) reúne as peças de navegação, títulos e cards.

A [prancha do Radar e dos recursos de membros](https://www.figma.com/design/SKTQ8K0Lr0OMGn0YeXcNX6/?node-id=23-220) reúne os dois temas e as peças de referência dos cards.

A [prancha de Benefícios](https://www.figma.com/design/SKTQ8K0Lr0OMGn0YeXcNX6/?node-id=24-2) mostra o catálogo público e o de membros nas duas aparências.

A [prancha de marcas de produto](https://www.figma.com/design/SKTQ8K0Lr0OMGn0YeXcNX6/?node-id=37-2) reúne as marcas das ferramentas por categoria.

A [prancha da Caixa de Ferramentas](https://www.figma.com/design/SKTQ8K0Lr0OMGn0YeXcNX6/?node-id=26-2) reúne a seção pública e as abas Ferramentas e Skills nos dois temas.

O [arquivo de design no Figma](https://www.figma.com/design/SKTQ8K0Lr0OMGn0YeXcNX6/?node-id=18-47) contém os componentes e as coleções Apogee · Claro e Apogee · Escuro. Os nomes das variáveis seguem os tokens da folha global. A [prancha no Canva](https://www.canva.com/design/DAHbZLP0ovA/vTuoITpHaGPcURylzn46hA/edit) reúne as duas composições para revisão visual.

## Aplicação

```tsx
<section data-ap-section="tonal" aria-labelledby="recursos">
  <h2 id="recursos" data-ap-title data-ap-reveal>{tituloExistente}</h2>
  <a href={destinoExistente} data-ap-card><h3>{nomeExistente}</h3></a>
  <button type="button" data-ap-button="primary" onClick={acaoExistente}>{rotuloExistente}</button>
</section>
```

O contêiner de interface das páginas públicas e de membros carrega `apogee.css` e `interface.css` antes da primeira pintura. Os componentes públicos e de membros declaram seus papéis no próprio HTML. A folha `interface.css` integra esses papéis às superfícies editoriais existentes. Páginas novas usam os atributos diretamente. A barra de comparação funciona apenas na prévia de oferta em loopback. O site continua responsável pelas permissões, filtros, destinos e estados.

Ao alterar o padrão, revise um controle em claro, escuro, teclado e movimento reduzido, além da tela em largura de celular. Compare textos, links e ordem de leitura com a versão de usabilidade em andamento.

# Sistema visual da Apogee

O contrato de tokens, as checagens e a checklist de revisão estão na [governança de design](../../docs/design/governanca.md).

A interface do site e da plataforma compartilha a folha `public/design-system/apogee.css`, carregada pelo contêiner de interface da rota. Use os atributos abaixo no elemento semântico que já executa a ação. O mesmo botão pode ser um link de navegação ou um botão de formulário.

| Elemento | Contrato |
| --- | --- |
| Ação principal | `data-ap-button="primary"`. Azul com rótulo claro sobre bege ou bege com rótulo marinho sobre azul. |
| Ação de compra | `data-ap-button="checkout"`. Verde escuro no tema claro ou verde luminoso no tema escuro, resposta ao pressionar, foco visível e animação desativada quando o usuário prefere movimento reduzido. |
| Ação secundária | `data-ap-button="secondary"`. Azul preenchido e borda contrastante. Prefira azul-claro em fotos e em seções de fundo azul. |
| Ação destrutiva | `data-ap-button="destructive"`. Preenchimento de alerta com rótulo contrastante. Use ao excluir dados ou remover algo de forma definitiva. |
| Ações em cards | `data-ap-card-actions` no grupo final. Em cards de uma mesma grade, alinhe os cabeçalhos e os grupos de ações às linhas compartilhadas e deixe o conteúdo expandir. |
| Filtro | `data-ap-chip`. O controle define seu estado com `aria-pressed`. |
| Card e painel | `data-ap-card` para conteúdo. `data-ap-panel` para uma superfície sobreposta, como menu ou filtros. |
| Seção | `data-ap-section` para a superfície principal ou `data-ap-section="tonal"` para a alternada. Preserve o grid, a ordem e os pontos de quebra da página. |
| Título | `data-ap-title` para títulos de interface. Inter local, peso intermediário e espaçamento óptico. Preserve a hierarquia de cabeçalhos. |
| Assinatura | `data-ap-signature` no elemento existente de “Building the future.”. Na Home, use GFS Didot local e texto claro sobre a faixa ultramarina (`--ap-ultramarine`). A quebra de linha pertence à composição editorial. |
| Navegação | Use `<AreaIcon area="radar" />` em menus quando ajudar a localizar uma seção. O rótulo textual identifica o destino. |
| Abertura do Radar | `data-ap-radar-hero` usa a antena do card Radar. Use a antena como ilustração apenas quando fizer parte da abertura. |
| Benefícios | `data-ap-benefits` identifica o catálogo público, a área de membros ou o detalhe da oferta. Os catálogos compartilham a carteira 3D no cabeçalho, os controles de busca e as cores de texto do Radar. As marcas dos parceiros mantêm seu fundo de origem. |
| Caixa de Ferramentas | `data-ap-toolbox-studio="editorial"` e `"catalogue"` aplicam o mesmo estojo aberto à seção da Comunidade e ao cabeçalho de membros. A busca, as categorias e os links usam os tokens de foco, texto e ação do Radar. |
| Eventos em destaque da home | Os cartões usam dois papéis claros e os grafismos de selo e grade nos dois temas. |
| Marca de produto | Use `ProductMark` dentro do título da ficha. O catálogo da Caixa usa `toolBrand` para identificar o produto pelo destino oficial. As marcas e suas origens ficam em `content/tool-brands.json`; marcas de parceiros e integrações reutilizam a arte já aprovada. Em Benefícios, `PartnerMark` usa a marca do parceiro. Sem arte cadastrada, a interface consulta o ícone do domínio oficial pelo serviço de imagens da Apogee. O catálogo e os salvos usam a mesma marca. Quando a origem não identifica o produto ou a imagem falha, as iniciais identificam o item. |
| Movimento | `data-ap-reveal` no título de uma seção para deslocamento de até 10 px durante a entrada no viewport. O conteúdo já começa legível. |

## Estudo 02

O azul principal (`--ap-cobalt`) destaca ações. O texto corrido continua em marinho sobre papel claro. O azul de ênfase (`--ap-accent`) atende também a textos pequenos. Os três papéis usam a mesma origem em `apogee.css`. As superfícies internas preservam a densidade de campos, tabelas e filtros.

- Na Home, mantenha `--ap-ultramarine` alinhado ao preenchimento de `land.svg` e `mobile.svg`. A assinatura e a abertura dos benefícios formam uma faixa contínua. O relógio das mãos controla a entrada dos pixels. A pesquisa que reutiliza as mãos mantém a própria legenda.
- Os cinco entregáveis ficam em carrossel no desktop e no celular. Setas, foco e toque horizontal funcionam em todas as larguras. O gesto vertical só avança os cartões quando a fileira cabe na tela. Cada gesto percorre uma posição. Nas duas extremidades, o gesto seguinte para fora da galeria continua pela página. Na galeria de benefícios, as trocas por gesto vertical, teclado e botões mantêm o deslizamento horizontal nos dois sentidos mesmo com “Reduzir movimento” ativo. A preferência continua valendo para as outras animações da página.
- Na Comunidade, a fotografia é o conteúdo principal. O carimbo e o papel ficam fora da área de interação. No Radar, a grade da antena ocupa o espaço disponível na abertura e preserva a posição da busca.
- Animações de entrada são progressivas. O conteúdo continua visível com movimento reduzido ou sem suporte a timelines de rolagem. Não inclua animações de rolagem automática ou dados congelados das prévias no site.

## Acesso à conta

Use `data-ap-auth` no contêiner de entrada, convite, cadastro, conclusão do perfil e recuperação. O formulário mantém a ação principal em destaque. Recuperação, troca de fluxo e ajuda usam links de texto. O link de recuperação fica na linha do rótulo de senha, depois do campo e do controle de visibilidade na ordem do teclado.

Reutilize `LoginPassword`, `AuthDivider` e `GoogleMark` de [auth-controls.tsx](../components/members/auth-controls.tsx). As duas apresentações secundárias de acesso ficam em [apogee.css](../public/design-system/apogee.css). Use `data-ap-auth-action="google"` para o provedor e `data-ap-auth-action="visibility"` somente dentro de `PasswordInput`. O login do Radar por MCP mantém seu próprio fluxo de autorização. O álbum e a pesquisa preservam o convite e o cadastro antes do login por e-mail.

## Janelas e menus flutuantes

Use [GlassDialog](../components/ui/glass-dialog.tsx) para cada janela. Passe o título em `heading` e abra o elemento por `dialogRef.current?.showModal()`. O navegador mantém foco e Escape. O conteúdo rola abaixo da barra. O vermelho fecha, o amarelo guarda a janela com seu estado no rodapé e o verde amplia ou restaura o tamanho. `busy` protege o fechamento durante uma gravação. Use `dismissOutside` somente quando o clique no fundo puder descartar a janela.

- Para excluir ou revogar, use [ConfirmAction](../components/ui/confirm-action.tsx). Apenas a confirmação explícita executa a operação.
- No diretório da Comunidade, `onStep` percorre somente os entregáveis disponíveis. Preserve os atalhos de URL, os nomes acessíveis e o destino de cada plano.
- Marque menus flutuantes com `data-ap-popup="menu"` e mantenha o expansor nativo. A navegação lateral dos membros recebe o vidro apenas quando abre sobre o conteúdo. Painéis no fluxo e filtros mantêm sua aparência.
- O bloco `popups` em `public/design-system/apogee.css` define material, fundo, bordas, controles e preferências de acessibilidade. Módulos locais podem ajustar `--window-width` e `--window-inset`. Ações de conteúdo continuam com preenchimento próprio.
- Os documentos de aula autônomos recebem o mesmo CSS e a barra de `scripts/lesson-window.js` pela sincronização das ações. Ao editar o script, revise e atualize o hash da política de conteúdo da aula Equipe IA. Preserve os limites de acesso.
- O prebuild rejeita diálogos avulsos, chamadas nativas de confirmação do navegador e popovers sem material identificado. Valide teclado, toque, restauração, rolagem, tema escuro, contraste e movimento reduzido.

## Botões em todas as áreas

Toda página nova, inclusive administrativa, herda as ações pelo layout raiz. O build do site e o do Radar executam o contrato de ações antes da compilação. O verificador examina componentes, rotas, classes de módulos CSS e declarações de estilo. Mantenha o HTML isolado de aulas sincronizado com o exportador. Confira a página renderizada antes da publicação.

Os sete tipos são principal, secundário, compra ou assinatura, destrutivo, filtro, ícone e expansor. Use exclusivamente os tamanhos `standard` e `large`. A compra assume o tamanho grande quando o grupo não define tamanho. Edite o raio em `--ap-action-radius`, a aparência em `--ap-glass-*` e as cores comerciais em `--ap-checkout-*`. A compra grande usa `--ap-checkout-min-width` como largura mínima quando há espaço. A largura acompanha o rótulo e respeita os limites do contêiner. Em cabeçalhos compactos, escolha o tamanho padrão. Use `checkout` para os rótulos de compra, pagamento e assinatura paga, inclusive nas alternativas sem JavaScript. Links de ajuda e ações de consulta mantêm a função original. Em escolhas de privacidade, use o mesmo destaque para aceitar e recusar. Para avisos curtos, use `data-ap-notice` com o papel acessível adequado.

Adaptação das diretrizes da Apple sobre [botões](https://developer.apple.com/design/human-interface-guidelines/buttons) e [acessibilidade](https://developer.apple.com/design/human-interface-guidelines/accessibility) para a web. Use o mesmo papel para uma ação antes e depois do login, inclusive na administração. Defina uma ação principal por decisão, com verbo e objeto. Dê às alternativas o mesmo tamanho e diferencie a prioridade pela cor. Mantenha aceitar e recusar equivalentes nos pedidos de consentimento.

Na administração, abra **Botões do site** em `/admin/botoes`. Escolha A (Essencial), B (Círculo) ou C (Painel) e use **Aplicar em todo o site**. A seleção vale após recarregar a página, inclusive no painel independente do Radar. O Radar consulta apenas a letra ativa por `GET /api/design/botoes` na rede interna. Se a Apogee estiver indisponível, ele usa C e volta a consultar na próxima abertura. A cor depende da função, mesmo quando o modelo muda. Para voltar ao desenho da home aprovado, aplique C.

O modelo C usa altura mínima de 2,875 rem (46 px na escala padrão), alvo de pelo menos 44 × 44 px CSS, texto de 0,875 rem com peso 600, raio de 0,8125 rem, espaçamento de 0,625 rem e quebra de linha sem cortar o rótulo. Quando há texto e ícone, separe os dois com um traço vertical. As setas de avanço ficam depois do texto. Nos demais ícones finais, use `data-ap-trailing`. Não reserve espaço para uma divisória em ações só de texto ou só de ícone. Use `data-ap-size="large"` no grupo de planos para manter as duas opções com altura mínima de 54 px e texto de 1 rem. Use `data-ap-icon-only` junto com o papel e o nome acessível nos controles com apenas um ícone. Confira foco, pressão, seleção, indisponibilidade, espera e movimento reduzido.

A estrela entre as mãos é parte da ilustração interativa. Preserve a silhueta oficial, sem disco, contorno circular ou fundo de botão. A área transparente de toque continua acessível pelo teclado com foco visível.

### Escolha do componente

| Intenção | Elemento | Regra |
| --- | --- | --- |
| Executar, confirmar ou enviar | `ActionButton` | O padrão é `type="button"`. Declare `type="submit"` para o envio. Use `busy` e `pendingLabel` para comunicar uma espera e bloquear novo envio. |
| Abrir um destino | `ActionLink` | Preserve o endereço e a navegação nativa. Links editoriais no corpo de um texto continuam links de texto. |
| Ação só com ícone | `IconButton` | Informe `aria-label`, contextualizando o item. O ícone decorativo usa `aria-hidden`. |
| Alternar um filtro | `FilterChip` | Use `selected` com o valor atual. Quando o filtro é um link, use `data-ap-chip` e `aria-current`. |
| Mostrar detalhes | `ActionSummary` | Use como primeiro filho de `details`. Use `summary data-ap-button="secondary"` para um comando de menu visível. |

Os componentes estão em [ui/actions](../components/ui/actions.tsx). O HTML nativo com os mesmos atributos também é suportado. Botões nativos sempre declaram `type`. Todo `summary` deve ter um papel de ação ou `data-ap-disclosure`. Um card que já é um link pode ter uma legenda visual secundária em `span`, mantendo uma única parada de teclado. Evite dois elementos interativos aninhados.

```tsx
<div data-ap-actions="">
  <ActionButton variant="primary" type="submit" busy={pending} pendingLabel="Salvando…">
    Salvar alterações
  </ActionButton>
  <ActionLink variant="secondary" href="/membros">Voltar</ActionLink>
</div>
```

Use verbos em português e mantenha o mesmo objeto ao entrar em espera, por exemplo “Enviar convite” e “Enviando convite…”. Reutilize [rótulos recorrentes](../lib/action-labels.ts) para o mesmo destino. “Criar conta gratuita” leva ao cadastro e “Ver planos de acesso” leva à oferta. Para operações irreversíveis, informe a consequência, peça confirmação e ofereça saída segura. Diferencie fechar uma janela, voltar à etapa anterior e cancelar uma operação.

### Alteração global e revisão

1. Edite [apogee.css](../public/design-system/apogee.css). As variáveis `--ap-control-*` governam altura mínima, fonte, ícone, espaçamento e preenchimento interno. As famílias `--ap-primary-*`, `--ap-secondary-*`, `--ap-checkout-*` e `--ap-destructive*` controlam as cores por papel. Use `--ap-focus*` para o foco. As regras compartilhadas ficam entre as marcações `actions:start` e `actions:end`. Preserve as duas faixas ao editar.
2. Aplique `data-ap-size="large"` no grupo para aumentar alternativas juntas. Deixe largura, posição e quebra do grupo com o layout local. O tamanho padrão usa preenchimento interno de 10 × 16 px e ícone de 18 px. O grande usa 14 × 20 px e ícone de 20 px com fonte raiz de 16 px. O texto pode aumentar a altura.
3. Na raiz, rode `python3 -B scripts/sync_actions.py --write` e confira a diferença. O Radar independente recebe uma folha gerada. As aulas isoladas recebem as regras compatíveis. E-mail e resposta de sala usam estilos em linha. A apresentação original de Out of Office tem integridade protegida. Os estilos de projeção ficam no player. Mantenha alinhados o DESIGN.md e os exemplos do Impeccable.
4. Execute `python3 -B scripts/sync_actions.py` e `python3 -B scripts/check-design.py` na raiz. Dentro de `make-it-fly-current`, execute `npm run check:actions`. A suíte normal inclui essas verificações de componentes. A integração contínua verifica as cópias derivadas e os testes do site em cada pedido de integração.
5. Para a conferência visual, inicie uma prévia de desenvolvimento local com `APOGEE_LOCAL_PREVIEW=1` e abra `/previa/botoes`. A rota exige as duas condições e não executa compras. Verifique 320, 390, 768, 1280 e 1440 px, texto longo, ampliação de 200%, ambos os temas, teclado, movimento reduzido e os cartões reais em que a ação aparece.

Os controles espaciais de imagem, marcação em foto, cartão, avatar, estrela e upload conservam sua geometria. A lista fechada em [action-contract.mjs](../scripts/action-contract.mjs) limita as exceções ao arquivo e uso correspondentes. Antes de aceitar outro tipo, valide a semântica, o alvo de toque, o nome acessível e o foco. A análise estática detecta marcação sem papel, variantes inválidas e personalizações diretas. Estilos herdados e controles gerados a partir de dados ainda exigem revisão na tela.

## Contraste dos botões

Reserve o verde para comprar ou assinar, o vermelho para ações destrutivas e o azul ou bege para ações principais. Os botões secundários, filtros, ícones e expansores usam tons de azul. Em todos os temas, verifique contraste mínimo de 3 para 1 entre a borda ou preenchimento e a superfície, e de 4,5 para 1 entre texto e preenchimento. Mantenha o preenchimento sólido. A variante de alto contraste reforça o azul sobre as superfícies claras. Teste foco, seleção, pressão, espera e indisponibilidade nos dois temas.

Use os pares de cores do mesmo papel de ação. Em uma seção que permanece marinho, declare `color-scheme: dark` nessa superfície. Em um cartão sempre claro, use `color-scheme: light`. Limite estilos de links de texto com `a:not(:where([data-ap-button], [data-ap-chip]))` para preservar as cores das ações.

O teste `tests/action-contrast.test.mjs` verifica as combinações padrão. Meça também o componente renderizado dentro do cartão ou painel real. Em ações sobre fotos use `data-ap-on-media` para criar uma faixa sólida de contraste. Verifique visualmente fotos e degradês em toda a área que o botão ocupa.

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

## Navegação global e novas páginas

Uma URL pública, privada, condicional ou de desenvolvimento precisa de uma entrada em `contracts/navigation.json` do serviço. A verificação `npm run check:navigation` roda também no `prebuild`. Registre a área e uma rota estática de saída (`back`), ou o destino exato (`to`) de um atalho. O registro descreve o destino de referência para revisão. Cada fluxo deve renderizar a saída no contexto certo e continuar validando autorização no servidor.

- O layout raiz conserva o salto para o conteúdo e o sistema global de ações. Use `SiteHeader` ou `EditorialPageShell` no site, `MemberWorkspace` para contas conectadas, `AdminShell` na administração e `AdminNav` no painel de fontes. O conteúdo recebe foco programático sem entrar na ordem de Tab. Exceções imersivas devem oferecer uma saída clara. Preserve URLs, slugs, atalhos antigos e URLs canônicas.
- O texto descreve o destino imediato. Criar conta abre o cadastro, Comparar planos abre a seção de preços e comprar usa o papel de checkout. Só ofereça inscrição em edição vigente. Na edição encerrada, indique data, gravação e álbum disponíveis.
- Pesquisa de menu só filtra destinos já autorizados. Coloque sinônimos em `components/site/menu-search.tsx`. Um item atual por região. Escape devolve foco ao acionador. Verifique teclado e toque em 320, 390, 768 e 1280 px, texto a 200% e as duas preferências de tema.
- A lista valida somente o estado de que precisa. No Blog, use `blogSelection` e `blogReturn`. Em catálogos, filtre antes de `resultWindow`, mantenha a contagem total, os destaques e o primeiro cartão novo. Ao voltar, recupere página, filtros, lote e foco. Sem item, explique a ausência e ofereça saída. Links compartilhados funcionam sem origem. Em ações protegidas use `safeNextPath` e texto genérico na entrada e na recuperação.
- A lista do mapa público deve excluir contas, ações privadas, prévias, administração e identificadores pessoais. Para cada rota nova revise sitemap, indexação e consentimento. Preserve a separação de cadastro e planos nas métricas agregadas. Consultas de pesquisa, identificadores privados e tokens ficam fora dos eventos.

### Antes de publicar

1. Rode o contrato, testes de navegação e de ações, lint, tipos e build em sequência pela fila. O verificador de destinos literais não avalia links calculados, fragmentos dinâmicos ou permissões em execução.
2. Cubra ida, Voltar do navegador e volta explícita. Verifique também lista vazia, item ausente, link direto, sessão ausente, perfil pendente, acesso gratuito, anual, compra avulsa, editor e administrador. Use dados fictícios. Abra o painel técnico somente na cópia local autorizada.
3. Compare cadastros concluídos e assinaturas iniciadas por visita com a linha de base agregada por dispositivo. Faça ensaios de reencontro de item, tempo de busca e busca sem resultado com dados sintéticos. A medição de resultado real exige período comparável e publicação autorizada.

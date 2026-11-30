# Apogee Community · Auditoria de UI/UX

**30 de novembro de 2026 · Fase 1 · Preparação, documentação e auditoria**

A Home explica que a Apogee é uma comunidade para criar com IA. A escolha de começar gratuitamente aparece tarde para quem chega de um anúncio ou busca. O botão principal leva à Comunidade, cuja abertura prioriza a assinatura anual. A conta gratuita sem cartão está depois dos destaques do Radar, Blog e Loja na Home. Em um teste anônimo a 390 × 844, o título do bloco gratuito ficou a aproximadamente 3.390 px do topo após o carregamento. O impacto sobre cadastros é uma hipótese de produto. A coleta desta fase mediu posição e verificou destinos.

**Prioridade proposta** · Trazer a conta gratuita e seus benefícios para perto do título, mostrar cedo uma oportunidade real do Radar e dar à assinatura anual um ponto de comparação claro. Corrigir na mesma frente o nome acessível do menu mobile e o movimento contínuo da faixa de apoiadores.

## Escopo e arquitetura

- Git local em `docs/impeccable-auditoria-20261130`, derivada de `6c4986a`. O [runbook de deploy](../apogee-routine-vps-deploy.md) registra `f3148f1` para a release de membros, e o diff até `6c4986a` contém apenas a atualização desse documento. As sessões abertas em produção são a fonte para o comportamento renderizado. A revisão do servidor em 30/11 permaneceu sem verificação direta, então diferenças de deploy posteriores são possíveis.
- O site auditado é o app [make-it-fly-current](../../make-it-fly-current/package.json). Usa Next.js 16.4.6 App Router, React 19.2.8, TypeScript, componentes de servidor e interações de cliente, CSS Modules e Tailwind 4. O repositório também contém um app na raiz, `radar-academico/`, `blog-worker/` e `event-photos/`. Banco, autenticação, serviços, pagamentos e integrações são contratos do produto, fora da implementação visual desta fase.
- Estilos combinam [globais](../../make-it-fly-current/app/globals.css), [tokens e papéis `data-ap-*`](../../make-it-fly-current/public/design-system/apogee.css), [integração por rota](../../make-it-fly-current/public/design-system/interface.css) e módulos locais. [Design scope](../../make-it-fly-current/components/site/design-scope.mjs) preserva as composições isoladas de Comunidade, Make It Fly, Gravação e Evento OpenAI.
- Amostra anônima inicial da Home com Playwright Chromium. Revisão posterior e interações no navegador interno do Codex, com sessão de membro já disponível para as áreas protegidas. Viewports CSS de 320 × 740, 390 × 844, 768 × 1024 e 1440 × 960, distribuídos conforme a rota. Todas as rotas listadas abaixo receberam inspeção por amostragem, com profundidade maior em Home, planos e Radar. Nenhuma conta, compra, cadastro de evento, integração, resgate, publicação ou envio de mídia foi feito.

## Critique · experiência e identidade

A estrela, a assinatura tipográfica e o marinho tornam a Home reconhecível. A composição em duas colunas funciona como peça de marca. No celular, a assinatura ocupa boa parte da primeira tela depois do título. Em tablet, perto do ponto em que a composição passa para uma coluna, o título ocupa várias linhas, reduzindo o espaço para a prova de produto. O tom melhora quando a página mostra oportunidades reais com organização, prazo e data de evento separados. O cabeçalho editorial do Blog mantém riqueza tipográfica e usa divisórias com menos superfícies empilhadas.

Na primeira visita, a pessoa encontra dois caminhos na abertura, uma faixa de integrações e vários destinos com ênfase parecida. “Ver recursos e eventos” leva à grade de recursos, em que eventos aparecem como link secundário. “Incluir no ChatGPT” e “Incluir no Claude” precedem a amostra do Radar e entram na jornada da área de membros. A página de Comunidade abre com “Assinar agora” e “Continuar com minha conta”. No mobile, o plano anual ocupa a primeira tela do comparativo e a conta gratuita vem abaixo. Cada caminho preserva uma função útil. A sequência dificulta inferir qual é o primeiro passo para quem ainda não tem conta.

### Avaliação independente da Home

A leitura visual foi feita antes da conferência do detector. Pontuação de especialista pela rubrica do Impeccable, de 0 a 4 por heurística aplicável. **22/36 (61%)**, faixa aceitável. Não houve teste com participantes ou comparação de conversão.

| Heurística | Nota | Evidência |
| --- | ---: | --- |
| Visibilidade do estado | 3 | Carregamento e contagem no módulo Radar. |
| Correspondência com a linguagem do usuário | 2 | H1 direto, faixa de integrações pressupõe contexto. |
| Controle e liberdade | 3 | Destinos diretos, links de retorno e Escape na navegação. |
| Consistência | 2 | O papel da ação gratuita muda entre Home e Comunidade. |
| Prevenção de erros | N/A | A Home não tem formulário de conta, compra ou ação persistente. |
| Reconhecimento | 2 | Radar e Benefícios são fáceis de identificar. O acesso gratuito exige mais navegação. |
| Eficiência | 3 | Atalhos diretos para recursos e planos. |
| Hierarquia e minimalismo | 2 | Astro e tipografia dão identidade. Há vários blocos com peso semelhante. |
| Recuperação | 3 | Radar da Home prevê recuperação e link para o catálogo em código. |
| Ajuda e orientação | 2 | FAQ está na Comunidade. Há pouca orientação perto das primeiras decisões na Home. |

## Audit · qualidade técnica

| Dimensão | Nota | Evidência |
| --- | ---: | --- |
| Acessibilidade | 2/4 | Semântica, skip link e Escape presentes. Divergência no nome acessível do menu e movimento contínuo sem pausa na faixa. |
| Performance | 2/4 | Fontes locais e Suspense no Radar. Existem custos potenciais de fonte ornamental e consulta no caminho da Home. Sem medição representativa de Web Vitals. |
| Temas | 2/4 | Tokens semânticos e variantes existem, com valores duplicados e escopos locais. Amostra de contraste da Home clara, sem matriz completa de temas. |
| Responsividade | 3/4 | A Home não apresentou overflow horizontal nos quatro tamanhos amostrados. A distribuição vertical e a composição a 768 px precisam de refinamento. |
| Integridade de implementação | 2/4 | Sistema de marca reconhecível. Sobreposição de regras, avisos de estilos repetidos e diferença entre shell e catálogo no Radar logado. |
| **Total** | **11/20** | **Aceitável, com lacunas relevantes.** Nota de auditoria amostral, sem certificação WCAG. |

**Acessibilidade e movimento.** O menu mobile mostrou “Menu”, com nome acessível “Abrir navegação” ou “Fechar navegação”. O texto visível precisa integrar o nome acessível pela WCAG 2.2 2.5.3 (A). Escape fechou os menus em desktop e mobile e devolveu o foco. A faixa “Energizados por” animou continuamente no navegador interno, com duração computada de 42 s e nenhum controle de pausa na faixa. O CSS prevê 18 s normalmente e 42 s quando o sistema pede movimento reduzido, ambos infinitos. A animação começa sozinha, dura mais de 5 s e aparece junto de outros conteúdos. Trate como falha de 2.2.2 (A). Use logos estáticos ou uma pausa acessível e mantenha os nomes dos parceiros. [Rotulagem no nome acessível, W3C](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) · [Pausar, parar ou ocultar, W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)

**Contraste.** Amostra de pares computados na primeira dobra da Home clara a 1440 px. H1 e fundo `#fbfcfe` tiveram 16,14:1. Texto auxiliar e mesmo fundo tiveram 6,92:1. O texto da ação principal teve 9,20:1 no extremo mais claro do gradiente declarado, conforme cálculo de luminância. A assinatura clara é um ativo de marca decorativo, `aria-hidden` na Home. A amostragem não abrange todas as cores de estado, temas, sobreposições e focos. [WCAG 2.2, W3C](https://www.w3.org/TR/WCAG22/)

**Performance.** Três navegações exploratórias da Home retornaram HTTP 200 no Chromium, com TTFB de 435, 185 e 147 ms e `DOMContentLoaded` de 1.120, 722 e 816 ms, respectivamente desktop, mobile e tablet. A coleta sequencial usa larguras diferentes e condições de cache e rede sem controle. Esses tempos descrevem as amostras, sem comparação entre dispositivos e sem validade como Core Web Vitals. O GFS Didot é um TTF de 191.168 bytes no repositório, usado acima da dobra. Isso identifica um candidato de medição, sem quantificar transferência ou impacto no LCP. A Home é dinâmica, aguarda disponibilidade de recursos para compor seções e já usa Suspense para o Radar. Meça LCP, INP e CLS com uma série de laboratório e com dados de campo quando disponíveis. [Entrada da Home](../../make-it-fly-current/app/page.tsx) · [Composição](../../make-it-fly-current/components/home/editorial-home.tsx) · [Fonte da assinatura](../../make-it-fly-current/components/home/journal-home.module.css)

### Jornadas e estados observados

| Superfície | Verificação renderizada | Cobertura restante |
| --- | --- | --- |
| Home | 320, 390, 768 e 1440 px. Sem overflow externo nas amostras. Menu mobile e Explorar com Escape e foco. Clique principal abre Comunidade com assinatura em destaque. | Zoom, leitores de tela e temas por matriz. Comparação de conversão. |
| Comunidade e planos | Em mobile, `#planos` posicionou “Escolha seu acesso” e a oferta anual na primeira tela. Gratuito aparece depois e contém “sem cartão”. | Cadastro anônimo completo e pagamento em ambiente de teste. A sessão interna já estava autenticada e a entrada de cadastro seguiu o fluxo de membro. Formulário anônimo revisado em código. |
| Radar | Sessão existente redirecionou `/oportunidades` à versão de membros. Loading observado. Painel de filtros abriu em mobile. Busca por Codex gravou `?busca=Codex` na URL e retornou 3 oportunidades na amostra. Busca sem correspondência apresentou “Nenhuma oportunidade encontrada” e “Limpar filtros”. | Versão pública em todas as resoluções, retorno de detalhe, gesto táctil físico, dinâmica de `Para você` e estados de permissões. |
| Membros e Benefícios | Tela “Seu próximo passo” presente no painel, com link para a Caixa na sessão observada. Benefícios logado mostrou catálogo, busca, categorias e voucher antes dos destaques no mobile. | Contas gratuita e assinante em fixtures próprias, voucher e cota de resgates, estados de falha, vazio e retentativa. |
| Blog, Galeria, Loja, Evento OpenAI, Termos e Privacidade | Títulos e conteúdos mostrados no navegador interno a 768 px. Largura do documento de 768 px nas seis rotas. Blog inspecionado também em desktop e Galeria em mobile. | Artigos longos e paginação fora do intervalo, estados de upload, compra, inscrição e testes de termos por versão. |

## Detector do Impeccable

Execução local do engine oficial 0.1.32 por meio da skill 4.12.0. Alvos `make-it-fly-current/app`, `make-it-fly-current/components` e `make-it-fly-current/public/design-system`, com `--json --no-design-system` para registrar a linha de base sem usar o novo `DESIGN.md`. Retorno **2**, que indica análise concluída com achados. **8 avisos de padrão** e nenhum advisory no JSON. O detector de código complementa a inspeção renderizada no navegador interno. A rodada do detector por URL abriria outro navegador e ficou fora desta coleta.

| Regra | Ocorrências | Triagem |
| --- | ---: | --- |
| `gradient-text` | 3 | A assinatura em `apogee.css:115` corresponde a uma escolha de marca. `commerce-hero.module.css:30` e `lunar-gravity-card.tsx:19` não tiveram uso confirmado nas rotas revisadas. Verificar alcance antes de priorizar. |
| `side-tab` | 3 | `community-offer.module.css:26` e `apogee.css:72` apontam para acentos de superfície. Em `apogee.css`, a regra também marca a aresta interna compartilhada e exagera sua equivalência a uma barra lateral. `workshop-voucher/form.module.css:96` codifica visualmente um estado da listagem de participantes. Preserve rótulo e diferenciação desse estado. |
| `border-accent-on-rounded` | 2 | `opportunities.module.css:661` marca a borda superior de fichas do Radar e pode ser revista junto da hierarquia dos resultados. `offer-preview.module.css:16` é de uma prévia e tem prioridade menor. |

A contagem não equivale a oito defeitos em produção. Nenhuma regra foi desativada ou adicionada à lista de exceções. [Detector e códigos de saída](https://impeccable.style/docs/detector/)

## Problemas e oportunidades priorizados

P0, P1 e P2 indicam a fase do produto no briefing. A severidade indica o efeito observado ou a gravidade de uma hipótese. Nenhum bloqueio completo de jornada foi reproduzido.

| Prioridade | Achado e evidência | Severidade | Impacto | Complexidade e encaminhamento |
| --- | --- | --- | --- | --- |
| P0 | Conta gratuita tarde na Home e assinatura no destino do CTA principal. Renderizado em ambos os fluxos. | Alta | Alto em aquisição | Média. `clarify` e `onboard` para oferecer uma entrada gratuita explícita no topo e explicar sem cartão e cotas com a copy aprovada. |
| P0 | Menu mobile tem nome acessível diferente de “Menu”. Navegador interno e código confirmam. | Alta · WCAG A | Alto para navegação por voz | Baixa. Incluir o rótulo visível no nome e preservar o disclosure nativo, Escape e foco. |
| P0 | Faixa de apoiadores sem pausa, inclusive sob a variante de movimento reduzido. | Alta · WCAG A | Alto para pessoas sensíveis a movimento | Baixa. `harden` e `animate` para usar logos estáticos ou controle de pausa com fallback parado. |
| P0 | Integrações aparecem antes da prova de utilidade. Hero precisa de quatro linhas a 320 px e o astro compete por espaço vertical em mobile. | Média | Alto em entendimento inicial | Média. `layout`, `distill` e `adapt` para equilibrar marca, conteúdo e ação. Nomear por resultado a ação de ligar o Radar ao agente. |
| P0 | Cadastro por e-mail apresenta quatro campos antes da alternativa Google. Erros de campo têm associação visível em código. O reposicionamento após resposta exige teste. | Média · código | Alto em ativação | Baixa a média. `onboard` e `harden` sobre ordem, rótulos e recuperação. Preserve requisitos, `next` e os provedores. |
| P0 | Em planos no mobile, o anual domina a primeira tela. A cobrança integral e a renovação já aparecem com texto. | Média | Alto em entendimento da oferta | Média. `typeset` e `clarify` para comparar gratuito e anual com entregáveis vigentes e condições legíveis. |
| P1 | No Radar logado, o texto encosta no início da superfície branca, depois de um cabeçalho separado. Busca, categorias, atalhos de emprego e filtros ocupam a primeira tela. | Média | Alto em busca e descoberta mobile | Média. `layout` e `distill` para agrupar controles, dosar densidade e explicitar filtros ativos. Preserve URL, contagem, retorno e recuperação. |
| P1 | “Seu próximo passo” oferece Caixa ou Radar com pouca explicação. Em `Para você`, o descarte por formulário não tem feedback dedicado no código. | Média · evidência mista | Alto em ativação | Média. `onboard` explica o valor da ação e `harden` valida feedback e foco, sem mudar personalização ou dados. |
| P1 | No Benefícios logado, voucher precede o catálogo mobile. No código, o catálogo público usa CTA gratuito em texto corrido e alguns cards duplicam destino de teclado. | Média · evidência mista | Médio a alto em descoberta | Baixa a média. Revisar posição dos atalhos e rótulos deixando elegibilidade, resgates e retorno intactos. |
| P2 | Galeria usa autoria como alt da imagem e erro inicial sem retentativa explícita. Progresso de preparação usa aproximação por tempo. Upload parcial pede feedback detalhado. | Média · código | Alto em acessibilidade e recuperação | Média. `harden` com arquivos fictícios. Descrição editorial nova pode depender de decisão de dados separada. |
| P2 | Blog pode combinar total positivo com “Nenhum artigo publicado” em paginação fora da faixa. Corpo de artigos longos tem poucas divisões semânticas. | Baixa a média · código | Médio em leitura e descoberta | Baixa a média. `clarify` para oferecer recuperação, preservar canônico e medição, testar acesso a fontes e navegação entre páginas. |
| P2 | Loja alterna rótulos para a espera de lançamento. Eventos sem agenda mostram aviso sem próxima ação em código. Termos e Privacidade têm um tema fixo. | Baixa a média · código | Médio em clareza | Baixa a média. Alinhar termos, recuperar estados úteis e revisar legibilidade editorial por rota. |
| P2 | Tokens semelhantes em três camadas e seletores globais por fragmento de classe compilada. | Média · código | Alto em manutenção | Alta se aplicada de uma vez. `extract` incremental via papéis e testes por rota, preservando as exceções. |

## Direção criativa proposta

**Marca editorial com utilidade imediata.** Manter o astro, o marinho e a assinatura existentes. Usar espaço e tipografia para dar autoridade ao título e abrir espaço para uma oportunidade real com fonte e prazo. Usar ativos de evento ou ferramentas com contexto verificável. Em catálogos, deixar que títulos, metadados e ações guiem a leitura, com divisórias antes de considerar mais cards.

- **Home** · Mostrar quem se beneficia, qual é o primeiro passo gratuito e que utilidade pode experimentar. Concentrar o topo em conta gratuita como CTA principal para visitantes e em descoberta de recursos como ação secundária. Posicionar a evidência do Radar em seguida. Eventos, Benefícios, Caixa e integrações recebem exemplos de uso ou prova verificável perto de seus destinos.
- **Comunidade e oferta** · Tornar a comparação fácil de achar no mobile. Mostrar entregáveis e condições reais da assinatura ainda na fase de decisão. Distinguir percurso de quem já tem conta e de quem está começando, usando URLs e condições existentes.
- **Plataforma** · Controles previsíveis, hierarquia de busca antes da densidade dos resultados e sinais claros de seleção, foco, vazio e recuperação. Integrar assinaturas visuais apenas onde ajudam a pessoa a localizar o recurso.
- **Referências conceituais** · Linear e Raycast para legibilidade de ferramentas e navegação. Vercel para hierarquia de interface. Stripe e OpenAI para explicar capacidades e condições da oferta. Apple e SpaceX para enquadrar poucos elementos de marca com precisão. Aplicar os princípios à gramática visual da Apogee.

## Plano por etapas e superfícies impactadas

Estimativas em dias úteis de implementação e validação de um engenheiro, após aprovação. Intervalos dependem de acesso a ambiente de teste e da cobertura de estados. O trabalho pode ser dividido em PRs revisáveis.

| Etapa | Escopo e arquivos candidatos | Esforço | Aceite |
| --- | --- | ---: | --- |
| 1 · Diagnóstico | `PRODUCT.md`, `DESIGN.md`, `AGENTS.md`, `.impeccable/design.json`, `.agents/skills/impeccable/`, relatório e evidências. | Concluída | Contexto persistente, revisão visual e técnica, detector e evidência de partida. |
| 2 · P0 Home e aquisição | `app/page.tsx`, `components/home/editorial-home.tsx`, `journal-home.module.css`, `home-radar*`, `components/site/site-header.tsx`, `site-mobile-navigation.tsx`, `red-bull-support*`, `mcp-connect-link.tsx`, `components/community/community-sales-page.tsx`, `community-plans.tsx`, `components/members/auth-forms.tsx`. | 3–5 dias | Conta gratuita e valor identificáveis logo na chegada. Exemplo de Radar na sequência. Teclado, voz, movimento, links, oferta, analytics consentido e SEO validados. |
| 3a · P1 Radar | `app/oportunidades/`, `app/membros/oportunidades/`, `components/opportunities/opportunities-board.tsx`, estilo do catálogo, filtros e navegação de membro. | 2–4 dias | Busca, filtros, voltar do detalhe, teclado, estado sem resultados e `Para você` com fixtures. |
| 3b · P1 Benefícios e membros | `components/benefits/preview-catalogue.tsx`, `workspace.tsx`, `benefit-card.tsx`, `app/membros/page.tsx`, `components/community/member-offer-overview.tsx` e shell de membros. | 3–6 dias | Próximo passo, busca e catálogo claros. Fluxo gratuito e anual confirmados nas permissões esperadas. |
| 3c · P2 Ecossistema | `components/blog/`, `components/gallery/`, `app/loja/store-experience.tsx`, `app/membros/eventos/`, `app/evento-openai/`, `app/privacidade/` e `app/termos/`. | 4–7 dias | Estados de leitura, recuperação e navegação. Jornadas de mídia, inscrição e compra em preview com fixtures. |
| 4 · Governança | `app/globals.css`, `public/design-system/apogee.css`, `interface.css`, CSS Modules por escopo, docs de decisões, proposta `.codex/hooks.json` e job de UI em `.github/workflows/`. | 2–4 dias | Tokens semânticos e componentes reutilizados, baseline de regressão e checagens auditáveis. |

Caminhos de app e componentes da tabela são relativos a `make-it-fly-current/`. A ordem proposta é `shape` para definir o que a primeira dobra deve resolver, `clarify`/`layout`/`adapt` na Home, `onboard`/`harden` nos pontos de ativação e recuperação e `polish` depois da revisão renderizada. Use `optimize` quando houver medição a comparar e `extract` quando a repetição tiver um papel comum verificado.

## Riscos técnicos e critérios de validação

| Risco | Verificação após aprovação |
| --- | --- |
| Quebra de SEO, links de campanha, `next` ou âncoras ao mover seções | Comparar metadados, canônicos, estrutura semântica, navegação, âncoras e destinos protegidos antes e depois. |
| Disparo duplicado ou perda de eventos ao mover CTAs | Usar fixture de consentimento. Validar preservação dos eventos vigentes, incluindo `annual_choose` e `checkout_start`, sem submeter pagamento real. Comparar aquisição usando o recorte de canal apenas quando os dados tiverem cobertura. |
| Mudança involuntária de cotas, acesso e oferta | Cobrir visitante, conta gratuita e assinatura. Reusar os contratos e consultar os valores vigentes no código. O PRD histórico não é a fonte para cotas ou preços atuais. |
| Risco transversal de CSS, acessibilidade e tema em rotas isoladas | Testar claro, escuro e preferência do sistema. Capturar Home e rotas de controle a 320, 390, 768 e 1440 px. Verificar zoom, teclado, nome acessível, foco, contraste, movimento reduzido, reflow e alvos. O padrão interno é 44 px. O mínimo WCAG 2.5.8 AA é 24 × 24 CSS px, com exceções. |
| Mudança de performance no carregamento da primeira dobra | Repetir capturas e métricas em condições controladas. Medir LCP, INP e CLS quando disponíveis em laboratório ou campo, com fonte, viewport e contexto registrados. |
| Trabalho concorrente nas branches de Blog, Radar e membros | Checar a revisão aprovada e o diff antes de cada etapa. Integrar a partir de base confirmada antes da implementação. Fazer lint, typecheck, build e testes disponíveis em sequência pela fila do Mac. |

[WCAG 2.2, tamanho mínimo dos alvos](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)

## Instalação e governança permanente

- Skill **4.12.0**, engine **0.1.32**, escopo local em [.agents/skills/impeccable](../../.agents/skills/impeccable/SKILL.md). A versão não estava presente na base nem nos diretórios de skills do usuário consultados. Instalação manual a partir do `universal.zip` oficial, extraindo apenas a distribuição Codex e anexando a licença. SHA-256 conferidos do ZIP (`b8bc3b6056ad6ebeebbb35cd7790a2328d5ad04bbcf7e45d1f45b593cb3a3b33`) e do engine Darwin arm64 (`36daa783fff56b9bc08836a311cf8cbe37cae92017b6e60e944dd06704e49024`). O engine foi usado a partir de cache temporário e a skill fica na branch. [Release oficial](https://github.com/pbakaus/impeccable/releases/tag/skill-v4.12.0) · [Pacote e checksum](https://github.com/pbakaus/impeccable/releases/expanded_assets/skill-v4.12.0) · [Checksum do engine](https://github.com/pbakaus/impeccable/releases/expanded_assets/engine-v0.1.32)
- A execução do `context` resolveu a raiz do projeto e confirmou a ausência inicial dos documentos canônicos. Os playbooks `$impeccable init` e `$impeccable document` foram executados nesta sessão lendo a skill e aplicando seus roteiros ao briefing explícito, ao código e ao navegador. O contexto de produto está em [PRODUCT.md](../../PRODUCT.md), o sistema existente está em [DESIGN.md](../../DESIGN.md) e a referência persistente está em [AGENTS.md](../../AGENTS.md). Ao abrir outra sessão do Codex na branch, `$impeccable` passa a ser descoberto pelo diretório `.agents/skills`. [Init](https://impeccable.style/docs/init/) · [Document](https://impeccable.style/docs/document/)
- Revisados os launchers, as fontes de download e verificação de checksum e o manifesto Codex. O manifesto upstream dispara `PostToolUse` após `Edit|Write|apply_patch` e `Stop`, e aponta para `.codex/skills/`, caminho diferente do diretório de descoberta usado aqui. A decisão desta etapa foi manter execução manual no branch. Hook, live mode, conta Impeccable e sincronização ficaram inativos. O padrão de criação de futuras interfaces ficou em aberto. A verificação local rodou com ambiente reduzido, `CI=1` e motor verificado. [Integração do Codex](https://github.com/pbakaus/impeccable/tree/main/.codex) · [Hooks](https://impeccable.style/docs/hooks/)
- **Tokens e decisões** · Mapear valores duplicados para papéis semânticos em `apogee.css` quando houver equivalência de uso. Migrar um componente por vez, registrar decisões com exemplos e conservar regras isoladas de campanhas. Preferir `data-ap-*` e contratos estáveis aos fragmentos de nomes CSS Modules.
- **Hooks** · Quando a adoção for aprovada, gerar ou ajustar o manifesto para o caminho instalado, validar os comandos e seus efeitos com projeto de teste e usar a etapa de confiança do Codex. Executar diagnóstico local antes de automatizar a revisão e evitar uma verificação de código ocultando findings antigos.
- **GitHub Actions** · Preservar o [workflow existente](../../.github/workflows/security-hardening.yml). Propor job de UI separado, com versão do detector fixada, saída SARIF ou JSON analisável, baseline da branch e avisos informativos na adoção. Só bloquear regressões verificadas após calibração. Acrescentar checks de acessibilidade e screenshots em preview isolado com fixtures.

### Checklist antes de publicar uma mudança de interface

- [ ] Comparar capturas da rota e fluxos afetados em desktop, tablet e mobile, com temas e estados pertinentes.
- [ ] Exercitar teclado, nomes acessíveis, foco, contraste, movimento reduzido e zoom.
- [ ] Verificar carregamento, falha, vazio, sucesso e retentativa com dados de teste.
- [ ] Confirmar URLs, âncoras, metadados, permissões, consentimento e eventos existentes.
- [ ] Rodar lint, typecheck, build, testes e detector, guardar evidências e registrar limitações.
- [ ] Obter aprovação para publicar o SHA revisado conforme o runbook.

## Capturas e limites desta entrega

Arquivos da Home anônima em [capturas](../../../outputs/impeccable-auditoria-20261130/capturas/). Os PNGs `home-desktop` e `home-mobile` mostram a primeira dobra sem sobreposição de consentimento. `home-primeira-visita-*` mostra o banner. `home-completa-*` é a captura longa, com o estado transitório de carregamento do Radar ainda visível na mobile. `home-tablet` registra a faixa intermediária. O navegador interno também exibiu capturas da Home, planos, Radar, Benefícios, Blog e Galeria durante a auditoria. [Saída bruta do detector](../../../outputs/impeccable-auditoria-20261130/detector-fonte.json).

As checagens de fase 1 foram revisão de código, detector de fonte, verificação de links e metadados da documentação e testes amostrais de produção no navegador. `git diff --check` passou para os arquivos autorais. A distribuição de terceiros mantém os bytes originais, incluindo CRLF e espaços preexistentes. Dispositivo físico, contraste da matriz completa WCAG, uso de leitor de tela, transações, testes ponta a ponta de todos os perfis, Web Vitals de campo e comparação antes/depois ficam para a validação da implementação. A branch contém preparação, documentação e a skill. A evolução das interfaces começa após aprovação.

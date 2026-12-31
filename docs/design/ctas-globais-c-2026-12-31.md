# Modelo C na Apogee

## Decisão

A home é a referência para a navegação pública, a Loja e a área logada. O modelo C mantém o mesmo formato nas três. O tipo de ação define as cores e a superfície determina a versão clara ou escura.

| Função | Fundo claro | Fundo escuro | Exemplo |
| --- | --- | --- | --- |
| Principal | Cobalto #303CEE | Bege #F8F3E7 | Ver coleção |
| Secundária | Azul #CFE1F4 | Azul #243F69 | Ver peça |
| Compra ou assinatura | Verde #007A45 | Verde #47E58B | Assinar plano anual |
| Destrutiva | Vermelho #AC2724 | Coral #FF7463 | Excluir foto |

O preenchimento é opaco e a borda marca o limite do controle. Em fotos e fundos azuis fixos, a alternativa azul-clara pode permanecer nos dois temas. O alto contraste mantém preenchimentos reforçados. Ações de consentimento equivalentes têm o mesmo destaque.

O raio é de 13 px na escala padrão. As alturas mínimas são 46 e 54 px. O ícone de avanço fica à direita, separado do texto por um traço. As ações só de texto ou só de ícone dispensam o traço. As miniaturas da Loja, os controles das janelas e a estrela interativa mantêm a geometria própria.

## Textos e destinos

- A abertura apresenta “Conhecer a comunidade” e “Comparar planos” aos visitantes. “Minha comunidade” leva o assinante à área de membros. A comunidade usa “Ver planos” na abertura, com destino na mesma página.
- “Ver coleção” abre a Loja. Cada “Ver peça” preserva o endereço com o identificador do produto e posiciona a foto junto ao nome. O contador mostra quantas peças estão no enquadramento. Na Loja, “Receber aviso” abre o formulário da peça escolhida.
- No painel, os textos informam o recurso que será aberto. No Radar, “Salvar na agenda” muda para “Na agenda”. O nome acessível informa a ação de remover e o evento. O texto não depende de passar o ponteiro.
- A fonte dos estilos é `make-it-fly-current/public/design-system/apogee.css`. O exportador `python3 -B scripts/sync_actions.py --write` aplica as regras compartilhadas ao Radar independente e aos materiais isolados, incluindo o raio no convite e no modelo de confirmação por e-mail.

## Validação local

Navegador interno, com larguras de 320, 390, 768, 1280 e 1366 px em cenários diferentes. A prévia funcional usa PostgreSQL de teste, contas fictícias, envio de e-mail bloqueado e pagamentos bloqueados. O preparo local passou a incluir as migrações existentes 0026, 0031 e 0034 para testar a lista de avisos e o contador de notificações.

| Área | Conferência |
| --- | --- |
| Home | Botões do cabeçalho e da abertura, cards de benefícios, avanço da vitrine, contagem e troca de largura mantendo a peça atual. |
| Loja | Abertura do moletom pela vitrine, foto ampliada, retorno à peça, abertura do aviso e revisão da tela estreita. Gestão dos cadastros em 320 e 1280 px. |
| Público | Comunidade e seção de planos, Radar, benefícios, blog, galeria, eventos Out of Office e Codex, entrada e redirecionamentos de gravação e Make it Fly. |
| Assinante anual | Entrada, painel, menu Minha conta, Radar, agenda, coleções, benefícios, ferramentas, notificações, suporte, educação e assinatura. Evento fictício salvo e removido com o teclado. |
| Administração | Entrada pela conta fictícia, painel, gestão de ferramentas, benefícios e cadastros dos drops. |
| Catálogo de componentes | Fundo bege e fundo azul, alturas, raio, destaque de compra, contraste do secundário com o ponteiro e controle de ícone sem texto. |

Os testes de largura reproduzem janelas do navegador interno. A inspeção por página foi amostral. A passagem pelo cadastro mostrou a tela de preparação. Não houve criação de conta real, envio de aviso, assinatura, compra ou publicação. Rotas com identificadores reais e a aplicação privada independente do Radar não foram percorridas individualmente.

## Verificações do código

Base local `4a7d70b8`. Durante a implementação, outros trabalhos avançaram a apresentação de preços e a rolagem da home. Uma comparação de três versões com `git merge-file -p` não apontou conflitos textuais nos arquivos em comum com `626569ce`, `b9372c79` e `24cdc165`. Esses trabalhos ficaram separados e a versão combinada não foi executada.

- `npm test` passou em 1.236 testes, sem falhas nem testes ignorados. `npm run typecheck` também passou.
- `npm run prebuild` verificou a classificação das ações, 119 páginas e 396 destinos literais do site.
- O contraste calculado entre texto e preenchimento secundário no repouso, sob o ponteiro e durante a pressão foi de 11,24, 9,72 e 8,67 no tema claro. No tema escuro, foi de 9,53, 7,67 e 6,50. A medição considera as cores sólidas de base e a mistura de cores de cada estado.
- A verificação equivalente no Radar independente passou em 9 páginas e 4 destinos literais. `npm run check:actions` passou em 24 testes. Essa seleção também integra a suíte completa.
- `npm run lint --` nos arquivos JavaScript e TypeScript alterados, `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e `git diff --check` passaram. O detector de design não encontrou novos problemas ou erros nos valores compartilhados.
- `APOGEE_LOCAL_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=2048 npm run build` concluiu a compilação local com um trabalhador e gerou as 71 páginas estáticas previstas. Essa compilação não envia arquivos a um servidor.

## Troca global pelo painel

Entre com uma conta de administração e abra [Botões do site](https://www.apogee.community/admin/botoes). A etiqueta **Em uso** mostra o modelo ativo. Selecione um cartão com o mouse ou pelo teclado. Os exemplos mostram uma ação principal, uma secundária e uma compra. A prévia não inicia compras, não altera a agenda e não envia avisos.

Use **Aplicar em todo o site** e aguarde a confirmação. As páginas já abertas passam a exibir a escolha ao recarregar. Para desfazer a mudança, aplique novamente o modelo anterior. As cores, os textos, os destinos e as permissões permanecem os mesmos entre A, B e C.

| Modelo | Formato |
| --- | --- |
| A · Essencial | Extremidades arredondadas e ícone simples |
| B · Círculo | Extremidades arredondadas e círculo sob o ícone |
| C · Painel | Cantos de 13 px e linha divisória entre texto e ícone |

O layout raiz lê a seleção do servidor. O formulário e a gravação exigem o papel de administrador. A rota consta no inventário como `P140`, sem medição pública. A seleção só admite A, B ou C. O servidor grava por substituição atômica em `/app/.next/cache/apogee/action-model`, no volume existente `apogee_site_next_cache`. A troca do contêiner conserva esse volume. Uma limpeza completa dele remove a seleção. Se o arquivo não existir, for inválido ou estiver ilegível, o site usa C. Preserve esse arquivo quando precisar limpar o cache.

As aulas e a sala de apresentação com HTML próprio recebem a escolha ao abrir. Os e-mails têm aparência gerada na compilação. O painel independente de ingestão do Radar usa a mesma seleção da Apogee. Na abertura de uma página, o servidor do Radar consulta o modelo sem compartilhar a sessão. Se a consulta falhar, o painel usa C até o próximo carregamento. A troca não requer uma nova publicação.

Na prévia local, um visitante foi direcionado ao login. Com conta fictícia de administração, o teste no navegador interno percorreu C → A → B → C, verificou a Loja com A, a home com B e a área de membros com C. O painel foi avaliado em 320, 390 e 1.366 px, inclusive com teclado. O formulário de produção permaneceu sem alterações durante os testes.

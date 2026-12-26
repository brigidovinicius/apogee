# Apogee · UX do Radar e das jornadas relacionadas

**Candidata local de 26 de dezembro de 2026.** O escopo termina na revisão local. Publicação, envio da branch, prévia hospedada e alterações de produção continuam fora desta entrega.

## Resultado da revisão

Código candidato `0919d62b3092450c783dbe7720a1319026031423` na branch local `chore/apogee-skills-ux-20261226`, a partir de `65f46e1`. As mudanças de interface foram concentradas nos problemas reproduzidos no Radar, agenda, coleções e eventos. As demais jornadas foram exercitadas nos limites descritos neste relatório.

| Verificação final | Resultado |
| --- | --- |
| Integridade | Oito arquivos e manifesto conferidos. As duas pastas originais correspondem à revisão `89e762c`. |
| Segurança e design | 9 testes de integridade e pacote e 6 testes do verificador de design passaram. O Impeccable 0.1.32 reportou zero achados e zero erros de tokens. |
| Geração de tipos, TypeScript e lint | Geração e TypeScript passaram. O lint registrou zero erros e quatro avisos em arquivos preexistentes sem alteração neste lote. Um em `gallery-admin.tsx:87` pelo uso de imagem HTML e três em `apogee-design-system.tsx:13–15` pelos links de estilos. |
| Suíte do aplicativo | 1.111 testes passaram, sem falhas, cancelamentos ou casos ignorados. |
| Compilação local | Next.js com webpack concluiu o build com 70 de 70 páginas estáticas. |
| Conteúdo do pacote | 3.705 arquivos de texto examinados em `static`, `server` e `standalone`. Nenhum dos marcadores procurados foi encontrado. As rotas `/previa/validacao`, `/previa/stripe` e `/previa/membros` apresentaram a tela 404. |
| Comparativo visual | A seleção do prazo de sete dias levou aos mesmos quatro resultados nas duas versões, com o mesmo conjunto de oito oportunidades. |

## Método e limites

O parecer foi separado da correção. A skill interna `apogee-ux-review` identifica tarefa, perfil, efeito e condições de aceite. Web Design Guidelines orientou a leitura de acessibilidade e dos formulários. Break UI orientou os estados difíceis em ambiente descartável, com dados fictícios. O Impeccable verificou os estilos pelo motor local fixado.

A comparação inicial utilizou o mesmo componente com oito oportunidades sintéticas e a visão de membro, em 390 × 844 px no tema escuro. A prévia isolada permitiu comparar a altura e os controles. O retorno do detalhe e o saldo permaneceram em aberto até o teste integrado.

A aplicação compilada foi servida no endereço de loopback com PostgreSQL de teste, logins fictícios e respostas simuladas do catálogo. O navegador interno foi o único navegador usado. Cobrança e envio de mensagens ficaram desligados. O painel de simulação, as credenciais de teste e a base foram mantidos fora do pacote de distribuição final. A área administrativa usou um substituto local da API editorial. As observações descrevem tarefas executadas em simulação, sem participantes externos ou métricas de conversão.

## Evidências de experiência

As referências às páginas e aos componentes partem de `make-it-fly-current/`.

| Tarefa e perfil | Problema observado | Alteração e como verificar |
| --- | --- | --- |
| Filtrar como membro | Na revisão `89e762c` o painel consumia 1.455 px e o prazo começava a 703 px do topo. | Em `components/opportunities/opportunities-board.tsx:361–402`, área e prazo vêm antes de quatro grupos. Com os grupos recolhidos o painel mede 590 px e o prazo começa a 259 px. Isso economiza 865 px de altura (59,5%). A pessoa continua fazendo uma abertura e uma seleção para filtrar por prazo. |
| Combinar filtros como visitante | Com a UF PR e 1,35 s de demora, selecionar área e prazo em sequência descartava a área na URL. | Em `opportunities-board.tsx:114,175`, o painel mantém as seleções pendentes até concluir a navegação. Selecionar Artes e design e Fim em até 7 dias antes da resposta. Conferir UF, área, prazo e página reiniciada. |
| Recuperar a lista como visitante ou membro | Após uma falha do catálogo, a tela pedia para voltar mais tarde. | Em `app/oportunidades/page.tsx:76` e `app/membros/oportunidades/page.tsx:54`, usar **Tentar novamente** após uma falha 503. O destino reconstrói a rota local com os filtros reconhecidos, a busca e a página. A primeira tentativa com uma âncora apenas mudou o fragmento da URL. A correção usa uma navegação nativa sem fragmento para recarregar a consulta. |
| Salvar e organizar como assinante | Ações repetiam o mesmo nome acessível. Uma pessoa navegando pelos controles não sabia qual evento iria alterar. | Em `components/opportunities/save-opportunity.tsx:45`, `add-to-collection.tsx:7`, `collection-form.tsx:20–59` e `app/membros/colecoes/[id]/page.tsx:32–34`, os nomes começam pelo texto visível e incluem o título. Na primeira correção, o link para limpar a busca restaurava os candidatos, mas o título ficava abaixo da área visível. O formulário e o link agora apontam para a mesma seção. Quando o conteúdo termina de carregar, o título recebe foco se a pessoa ainda não estiver em outro controle. |
| Encontrar mídias e editar um item | Havia vários links chamados **Abrir mídias do evento** ou **Editar ou excluir**. | Em `app/membros/eventos/page.tsx:13`, `opportunities-board.tsx:646` e `admission-process-card.tsx:44–48`, conferir o título no nome acessível. O destino e os controles de acesso foram preservados. |

## Demais jornadas

- **Início e Comunidade** — O menu fecha com Escape e devolve o foco. A chamada de cadastro conduz aos planos. A opção gratuita abre o cadastro. A assinatura apresenta condições de renovação. O primeiro campo inválido recebe foco no envio vazio. A escolha de medição e as regras de oferta foram preservadas.
- **Visitante e membro gratuito** — Na página 2, conferir o detalhe, voltar pelo link, repetir com o botão do navegador e recarregar. No teste com o perfil gratuito, uma abertura reduziu o saldo de 10 para 9. Reabrir a mesma oportunidade manteve 9, com 10 disponíveis em Benefícios. Uma ficha tinha prazo de inscrição em 30/12/2026 e realização em 30/01/2027. A ficha sem data continuou identificada como tal. Um membro comum recebeu acesso negado no painel administrativo.
- **Conta sem saldo** — O novo item ficou bloqueado e ofereceu o acesso anual. Um item já consultado continuou disponível com a fonte oficial.
- **Assinatura** — Um evento salvo apareceu na agenda. Uma coleção privada criada na base de teste manteve o evento após recarregar. A Caixa de Ferramentas e a Trilha diferenciaram o acesso conforme o plano. A busca sem correspondência em Benefícios permitiu recuperar as 15 ofertas fictícias.
- **Blog e galeria** — Uma página de artigos inexistente ofereceu o retorno à última página disponível, de onde foi possível abrir um artigo. A galeria sem fotos comunicou o estado vazio e ofereceu o caminho para a área de envio. Nenhum arquivo real foi enviado.

## Segurança das skills e do pacote

- A revisão local `89e762c` fixa o manifesto e as seis entradas dos originais, com licenças. A revisão `06850b7` inclui a skill própria e sua matriz. Um verificador extraído para fora da árvore sob revisão conferiu os oito arquivos. O hash SHA-256 do verificador é `c6dc413a2d2009b46fb6bdfecce0506d611e01a925b183b5a624345caa378d5a`. Reter uma referência previamente aprovada ao auditar uma alteração futura.
- Os documentos orientam o agente. O isolamento técnico adotado aqui veio do ambiente de execução. O motor 0.1.32 exige um executável local com hash aprovado para o sistema. No Mac, o processo foi testado com bloqueio de rede e escrita. Os comandos de edição e encerramento foram exercitados com eventos sintéticos. Como o motor não pode gravar o cache, a checagem completa foi feita manualmente. A confiança automática nos novos comandos depende do Codex em cada ambiente.
- O servidor de teste e as ferramentas do projeto usaram um perfil limitado à máquina local. O teste de saída externa foi bloqueado. A verificação automática no GitHub foi revisada em arquivo. Ela ainda precisa de rede para provisionar o binário fixado no Linux e não foi acionada nesta entrega.
- O primeiro build incluía exemplos de desenvolvimento e uma senha fictícia de demonstração. Mesmo com as telas protegidas, havia bytes desnecessários no pacote. As importações agora ficam limitadas ao desenvolvimento, com exclusão explícita dos dois arquivos de demonstração no rastreamento do servidor. O verificador examina marcadores conhecidos em arquivos de texto, sem imprimir os valores encontrados. O teste é complementar à revisão de código e de acesso.

## Reteste dos pontos críticos

| Cenário | Resultado observado no navegador interno |
| --- | --- |
| Demora de 1,35 segundo | Com a UF PR, área de Artes e design e fim em até sete dias, a lista retornou 14 resultados. Antes, retornava 18 porque perdia a área. Durante a espera, as duas seleções ficaram visíveis e a ação de ver resultados indicou atualização. |
| Cinco critérios simultâneos | Com a mesma área, prazo e UF, acrescentar Curitiba e o termo “design” retornou sete registros. Mudar para SC descartou a cidade anterior. A escolha de Presidente Castello Branco apareceu por extenso e a combinação sem correspondência permitiu restaurar os 56 registros. |
| Recuperação de erro | Com 56 registros, área e prazo filtraram 30. Após falha 503, **Tentar novamente** recuperou a página 2 e os filtros nas duas rotas, inclusive quando a URL era idêntica. |
| Abrir, retornar e recarregar | Na segunda página, o detalhe da oportunidade fictícia 53 voltou ao cartão correto com a busca preservada. O link de retorno e a recarga posicionaram o cartão a 96 px do topo. A volta pelo navegador manteve o foco e o título visível, com variação da posição vertical em função da rolagem anterior. |
| Teclado | Enter abriu o painel e os grupos. Tab percorreu os controles com contorno visível. Escape devolveu o foco ao botão. A ação de ver resultados transferiu o foco à região da lista. Limpar dentro do painel devolveu o foco ao título. |
| Variação de conteúdo | Foram exercitadas listas com 0, 1, 8 e 1.007 itens. O contador usou o singular com um item e o separador brasileiro com 1.007. O estado vazio geral distinguiu-se da busca sem correspondência. |
| Tamanho de tela e tema | Os painéis público, de membro e administrativo foram conferidos a 320, 390, 768 e 1.440 px nos temas claro e escuro, com preferência por movimento reduzido. Não houve excesso horizontal persistente. Em 390 px, a visão de membro mediu 590 px sem seleções e 615 px com área e prazo ativos. |
| Texto e zoom | A fonte raiz simulada de 32 px em uma tela de 320 px manteve área e prazo completos abaixo dos campos e permitiu chegar aos resultados. No zoom visual de 200% do navegador, a seleção e o comando de teclado levaram o foco à lista. O zoom visual e a ampliação de fonte foram medidos separadamente. O clique em **Ver 30 resultados** também transferiu o foco à lista no zoom de 200%, após deslocar a janela ampliada até o botão. |
| Contraste | No painel escuro, o texto sobre o preenchimento ficou em 13,55 para 1 em **Ver resultados** e 8,73 para 1 em **Limpar filtros** ativo. No claro, o texto da ação primária ficou em 11,44 para 1. Valores calculados a partir das cores renderizadas nesses controles. |
| Coleções | Em 390 px no escuro e em 1.440 px no claro, **Limpar busca** voltou à seção **Adicionar eventos**. O título recebeu foco a 112 px do topo. No celular, Tab passou ao campo de pesquisa. A oportunidade escolhida continuou na coleção privada após recarregar. |
| Administração | A conta administrativa de teste filtrou os 56 itens para 30. Cada link de edição identificou a oportunidade. Nenhuma alteração administrativa foi confirmada. |

## Como repetir a revisão

1. Em uma cópia aprovada do projeto, compare o verificador com a referência independente e siga `docs/design/governanca.md`. Na raiz, use `python3 -IB scripts/verify_ux.py`, `shasum -a 256 -c .agents/skills/ux.sha256`, `python3 -IB scripts/test_ux_security.py` e `python3 -IB scripts/test_check_design.py`.
2. Para a revisão por tarefa, invoque `$apogee-ux-review` com rota, perfil e objetivo. Exemplo de pedido — “Revise o Radar como membro gratuito. Combine área, prazo e cidade, abra o detalhe e volte à mesma página. Registre a posição do foco, o saldo e os casos sem evidência. Use somente a prévia isolada no navegador interno.”
3. No Mac, confira a fila local e faça uma tarefa por vez. Em `make-it-fly-current`, os comandos equivalentes são `npm run typegen`, `npm run typecheck`, `npm run lint`, `npm test` e `npm run build`. Na execução desta entrega foram usados os mesmos executáveis do projeto através da fila, com ambiente de teste isolado. As verificações de regressão estão em `tests/radar-ux.test.mjs`, `tests/radar-catalogue.test.mjs` e `tests/out-of-office.test.mjs`.
4. Na raiz, use `python3 -IB scripts/check-design.py` com o motor verificado e `python3 -IB scripts/check_ux_bundle.py` com o build completo. Verifique também `git diff --check`. O relatório automático não substitui o reteste da navegação na aplicação.
5. Para reproduzir a falha de concorrência, simule 1,35 segundo de atraso no catálogo da prévia, escolha PR, marque a área e altere o prazo antes da primeira resposta. O total depende dos dados. Os três filtros devem permanecer na URL. Para a falha de recuperação, devolva 503 na página 2 com filtros, restabeleça o catálogo e selecione **Tentar novamente**.

## Decisão

Manter a candidata local para aprovação visual. A validação abrange a aplicação e os perfis sintéticos. Não abrange a infraestrutura de produção, pagamentos, envio real de mídia, sessão com leitor de tela ou dispositivo físico, testes com participantes ou execução do workflow remoto. Uma futura publicação exigirá autorização, conferência da revisão da VPS, registro da revisão estável para reversão e verificação de saúde, rotas e permissões após a troca.

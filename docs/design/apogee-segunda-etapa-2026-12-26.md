# Apogee · Segunda etapa de UX e interface

Revisão local de 26 de dezembro de 2026. A base de comparação é `bcb5e23`, que já contém o redesenho do Radar e os banners originais. O comparador roda no Mac com dois builds, a mesma base descartável e contas fictícias. Nada foi enviado à produção.

## O que muda para cada pessoa

As referências de código partem de `make-it-fly-current/`.

| Tarefa e perfil | Evidência e efeito | Mudança e confirmação |
| --- | --- | --- |
| Conhecer a Apogee como visitante | A seção de benefícios colocava cinco colunas estreitas lado a lado. Só quatro tinham destino e as ações apareciam como setas. | `components/home/editorial-home.tsx:117` e `journal-home.module.css:435`. Duas chamadas largas e três abaixo no computador. Cada uma identifica o que abre. Em tela pequena continua sendo possível percorrer os cartões. |
| Comparar os recursos e escolher um plano | Quatro colunas davam pouco espaço às descrições e aos links. | `components/community/community-editorial.module.css:616`. Imagem e texto lado a lado em telas grandes. Condições de compra, preço, renovação e separação da inscrição nos eventos preservados. |
| Escolher a próxima tarefa como membro | A agenda com quatro itens salvos deixava um grande espaço vazio. O capítulo com instruções ocupava a menor coluna. | `app/membros/page.tsx:69` e `member-home.module.css:1`. Agenda e próximo passo em painéis alinhados. O capítulo ganha mais espaço. A lógica de acesso e os estados sem assinatura continuam no servidor. |
| Encontrar uma seção no celular | Percorrer o menu extenso para chegar a um recurso exigia rolagem. | `components/site/menu-search.tsx:15`, `components/members/member-bar.tsx:45` e `components/admin/admin-nav.tsx:55`. A busca ignora acentos e usa somente os destinos entregues pelo menu. No navegador interno, buscar “calendario” apresentou apenas Meu calendário. |
| Entrar ou se cadastrar | A pessoa precisava redigitar a senha se quisesse conferir um possível erro. | `components/members/password-input.tsx:7`. A senha começa oculta. Mostrar e ocultar preservam o campo, o preenchimento automático e a validação, sem disparar o formulário. Conferido com o campo vazio. |
| Editar perfil | Foto, nome e bio eram empilhados numa coluna com largura fixa. | `components/members/members.module.css:1087` e `components/members/profile-form.tsx:111`. Foto e texto em áreas distintas, com contador de caracteres e aviso de visibilidade. Conferido sem transmitir uma foto. |
| Escolher um benefício | No celular os nomes das abas podiam quebrar no meio da palavra. Uma primeira versão do ajuste deixou a seleção sem contraste. | `components/members/resource-header.module.css:40` e `components/benefits/benefits.module.css:235`. Abas em linhas adaptáveis, validade com calendário e condições acima da ação. |
| Ir direto a uma categoria de ferramentas | Para mudar de grupo sem restringir a busca era necessário percorrer a lista. | `app/membros/ferramentas/page.tsx:88`. Índice com contagens e destinos apenas para grupos com resultados. A primeira base de teste usava URLs de exemplo rejeitadas pela validação. Só os dados fictícios foram corrigidos. |
| Ler artigos públicos e de membros | O artigo detalhado não tinha navegação por seção. | `components/blog/blog-article.tsx:86`. Índice para três ou mais subtítulos. Os links permanecem distintos mesmo com títulos repetidos. Verificados três destinos no artigo de exemplo. |
| Acompanhar eventos, aulas e avisos | Datas e locais tinham pouca distinção, os capítulos disponíveis e futuros precisavam de hierarquia e o perfil de notificações perdia contraste no escuro. | `components/eventos/eventos.module.css:210`, `app/membros/trilha/tracks.module.css:232` e `app/membros/notificacoes/notifications.module.css:125`. Datas e locais separados, ações do capítulo agrupadas e avisos não lidos com indicação textual. |
| Consultar cadastros como administrador | Em 1.280 px o título de cadastros e os textos dos botões eram divididos em fragmentos. | `components/admin/admin.module.css:1204`. O cabeçalho permite que as ações ocupem outra linha. A navegação usa ícones em vez de abreviações. |

Loja, galeria, assinatura, fórum, preferências, formulários de pesquisa, privacidade e rodapés também receberam ajustes específicos. O estilo compartilhado ficou restrito à interface da Apogee. A folha global da campanha Make It Fly, o componente de banner dos membros, a animação de abertura, os arquivos públicos de marca, as dependências e a camada de dados permanecem iguais à base.

## Como foi verificado

- **Apogee UX Review** separou visita pública, autenticação, conta de membro e administração. A análise distingue páginas efetivamente abertas dos fluxos protegidos que exigem credenciais, compras ou dados reais.
- **Web Design Guidelines** orientou a revisão de formulários, controles com nome acessível, links de seção, foco de teclado, alvos de toque e quebra de palavras.
- **Impeccable** orientou a hierarquia visual e o uso dos tokens. `python3 -B scripts/check-design.py` não apontou achados nem erros de tokens na versão local 0.1.32.
- **Break UI** orientou casos com listas vazias, dados extensos, títulos repetidos, controles em 320 px e alternância de tema. Contas, exemplos e controles de simulação ficam fora do código distribuído.
- Conferência de integridade local com `cmp` do verificador previamente revisado, `python3 -IB scripts/verify_ux.py` e `shasum -a 256 -c .agents/skills/ux.sha256`. Oito arquivos e o manifesto conferidos, sem instalação ou atualização das skills.
- O primeiro ciclo identificou cinco regressões de marcação e isolamento. Todos os 59 testes da seleção foram aprovados depois das correções. A compilação local com `next build --webpack` gerou 70 de 70 páginas estáticas. ESLint sem erros. Permanecem os quatro avisos prévios em `gallery-admin.tsx:87` e `apogee-design-system.tsx:13–15`.

- `python3 -IB scripts/test_ux_security.py` e `python3 -IB scripts/test_check_design.py` concluíram 9 testes de segurança e 6 do verificador de design.
- `node --test --test-concurrency=1 tests/*.test.mjs` concluiu 1.116 testes sem falhas, cancelamentos ou casos ignorados. Após o último ajuste ao fechar o menu e à identificação dos links da página inicial, mais 64 testes direcionados passaram, além do lint nos dois arquivos. Comandos de projeto executados em série pela fila do Mac.
- `tests/site-usability.test.mjs:19` cobre busca sem acentos e destino ausente, `:35` protege as propriedades da senha e `:46` verifica IDs de subtítulos duplicados e escape de texto.

- A configuração de prévia omite o diretório de distribuição. Para inspecionar o pacote, uma cópia isolada recebeu o mesmo código e foi compilada separadamente, com acesso externo bloqueado. `python3 -IB scripts/check_ux_bundle.py` não encontrou os marcadores conhecidos em 3.712 arquivos de texto de `static`, `server` e `standalone`.

## Conferência final no navegador interno

Em cada versão, 44 rotas ou cenários receberam medições em 320, 390, 768 e 1.440 px. Entre eles estão uma busca longa e uma sem resultados em aplicativos. Nas 176 medições de cada versão, não houve excesso de largura do documento acima da tolerância de 2 px, falha de carregamento detectada ou redirecionamento inesperado. A comparação interativa oferece 49 destinos, incluindo âncoras e diferentes estados do Radar. O total não representa todas as URLs dinâmicas possíveis.

O instrumento reconheceu banners em 23 dos cenários. Entre as 92 comparações de altura, a diferença ocorreu somente nas cinco variantes da Caixa de Ferramentas em 390 px. A redução das margens externas do catálogo acomoda o título em uma linha, com 185 px de altura total em vez de 217 px. Arte, texto, ação e componente originais permanecem os mesmos. A altura, isoladamente, não comprova igualdade pixel a pixel.

**Corrigido e retestado.** A seleção de Benefícios ficou legível em 320 px no tema claro e 390 px no escuro. O controle do perfil em Notificações voltou a ter contraste. O painel exibiu o título de cadastros e seus dois botões sem fragmentar palavras. A lista de aplicativos abriu com seis entradas e seis destinos de categoria. Limpar a pesquisa manteve o menu móvel aberto. No computador, a seta para baixo levou o foco ao resultado e Escape voltou ao campo vazio. O fechamento do menu considera o caminho original do evento em `components/members/member-navigation.tsx:15`.

## Limites

A medição de largura detecta rolagem horizontal do documento. Não comprova por si só que todo texto tem contraste ou que cada controle funciona. A revisão visual usa exclusivamente o navegador interno. Não houve teste com participantes, leitor de tela real, credenciais reais, cobranças, envio de mensagens ou sincronização externa. Campanhas com direção visual própria foram preservadas. A comparação não autoriza publicação.

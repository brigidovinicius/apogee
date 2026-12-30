# P0 de classificação do tráfego

Revisão de 30/12/2026 sobre `6eda4eb7`, que inclui o [P0 dos calendários](p0-jornadas.md). O recurso vem desligado por padrão. Em produção, a revisão `e150f46e` ativou a [comparação por página](https://www.apogee.community/admin/comportamento?versao=trafego) às 20h13 de Brasília em 30/12/2026. Para o estado das publicações, consulte o [registro de implantação](../apogee-routine-vps-deploy.md).

## O que o painel responde

Em **Administração → Comportamento → Comparar humanos e bots**, escolha página, período e dispositivo. A tela `/admin/comportamento?versao=trafego` compara as jornadas nas versões 2, 3 e 4. O seletor **Comparar por** organiza o quadro por visualizações, leituras em foco, navegações, acionamentos, leituras com ação, objetivos ou respostas da agenda. Abra o nome da página para ver os eventos por controle e destino. Para um post específico, abra sua jornada no Blog e use o mesmo botão. **Exportar eventos em CSV** respeita período, dispositivo, página, post e proteção por volume. A coluna de contagem agrega o intervalo selecionado.

A seção **Ver categorias anteriores** usa somente v1 e inclui ações registradas. Pode haver sobreposição com as outras versões. Evite somar essas séries. Dados anteriores à ativação continuam em seus relatórios originais. Uma lacuna nas colunas não equivale a zero visitas. Os relatórios gerais mantêm os eventos aceitos, exceto os testes identificados, para permitir comparação sem excluir tráfego por engano.

O escopo permanece o do [inventário por endereço](p0-cobertura.csv). Há 50 modelos diretos, com 38 detalhados, dois formulários mínimos e dez apenas com abertura. As 411 posições detalhadas estão no [mapa de ações](p0-posicoes.csv). O Blog conserva o recorte individual por código publicado. As oportunidades, fichas de calendário e outras rotas dinâmicas continuam por modelo. As demais 89 fichas mantêm suas decisões de privacidade e medição na origem. As medições funcionam com JavaScript e consentimento. Não representam todas as requisições HTTP, todos os robôs da internet ou pessoas únicas.

## Como decidir a classe

A API classifica cada lote aceito em ordem de prioridade. O corpo continua limitado aos eventos do contrato de cada versão. O cliente só informa um sinal qualitativo. O servidor não aceita uma classe escolhida pelo navegador.

| Classe | Evidência | Interpretação |
| --- | --- | --- |
| Teste interno | Marcador de teste verificado no servidor com uma chave configurada somente em ambiente seguro | Segregado dos contadores gerais. O marcador precisa acompanhar cada requisição do ensaio, inclusive confirmações. Sem ele, uma execução automatizada pode entrar em outra classe |
| Automação identificada | Agente de robô declarado ou navegador que informa WebDriver | É uma declaração técnica. Não autentica o proprietário do robô |
| Automação suspeita | Assinatura conhecida de cliente de script ou navegador sem interface | A ferramenta pode estar sendo operada por uma pessoa |
| Humano provável | Navegador reconhecível, requisição de mesma origem com metadados previstos e página visível com foco, WebDriver negativo e ativação recente ou roda de rolagem confiável | Estimativa sujeita a erro, inclusive por automação que imita o navegador |
| Inconclusivo | Evidência insuficiente, leitor silencioso, cliente antigo ou cabeçalhos incompletos | Pode incluir pessoas reais. Não excluir automaticamente |

A autoridade do servidor é limitada à evidência disponível. O sinal de navegador pode ser imitado. Não se usa essa classe para negar acesso, decidir pagamento, bloquear conta ou verificar identidade. Não temos uma taxa de acerto estimada com tráfego real.

### Janela inicial

Enquanto falta evidência em uma página detalhada, o navegador conserva o lote em memória por uma janela de aproximadamente 15 segundos, sem chave de visitante. Uma interação antes do primeiro envio beneficia também a abertura. Uma saída rápida, a ocultação, a pressão na fila ou um envio explícito podem encurtar o prazo. Após o primeiro envio, o sinal fica estável naquela abertura. Uma pessoa que interaja apenas depois do prazo pode continuar inconclusiva. Em telas mínimas não se instala essa escuta de interação.

Uma navegação nova reinicia a avaliação. A retirada de consentimento descarta os eventos ainda em espera. Nenhuma janela de tempo ou falta de clique classifica sozinha um robô. Encerrar o processo antes do envio pode perder o lote. O sinal não é um identificador e não liga sessões, contas ou compras.

A API aplica a validação existente de origem, lote, vocabulário e frequência. DNT e GPC interrompem a medição. O processamento usa o agente do navegador em memória. Os contadores não guardam esse texto, IP, chave de teste, URL crua ou informação digitada. A opção de medição informa o uso de sinais para estimar automação. A jornada associada a contas e os totais operacionais independentes continuam separados.

### Contagem

Uma abertura pode gerar várias navegações e ações. Nas jornadas detalhadas um acionamento adicional na mesma posição é uma repetição. A leitura com ação conta no máximo uma vez. Navegar indica intenção de saída e não confirma a chegada. O objetivo depende da página. Em v1 os acionamentos são os do mapa de botões e os outros eventos ficam discriminados na tabela detalhada. Não some métricas diferentes como se fossem pessoas.

A classificação cria quatro tabelas diárias com as restrições das respectivas fontes e uma visão conjunta. A gravação ocorre na mesma transação do agregado de origem. Um erro de esquema pode impedir o lote inteiro. As tabelas usam horário de Brasília e janela de 90 dias com limpeza em novas gravações da respectiva série. As células protegidas precisam de pelo menos cinco aberturas por dia, modelo, dispositivo, classificação e, quando houver, post. O corte acontece antes das somas e do CSV. Em recortes protegidos, a soma visível pode divergir do agregado anterior.

## Testes e critérios de publicação

- Passaram os 213 testes selecionados na primeira revisão. Após a revisão do teste de integridade, passaram os 1.227 testes da suíte completa, a compilação local, a verificação de tipos, o ESLint dos 28 arquivos de código e testes alterados, a sincronização de ações, a verificação de design e a revisão automatizada de navegação em 119 páginas e 392 destinos.
- Em PostgreSQL temporário, foram exercitados os quatro formatos, as cinco classes, a separação dos testes, as confirmações, a proteção de baixo volume, o histórico, o painel e a exportação. O ensaio cobriu ainda a ativação desligada e a rejeição de combinações inválidas.
- A matriz externa de simulação executou 3.660 cenários, 10.770 lotes aceitos e 7.320 recusas. Incluiu 159 códigos do Blog em dois canais e dois dispositivos. Esta contagem mede casos de teste. A suíte versionada também percorre os 50 modelos nos dois dispositivos e nas cinco classes.
- O Chrome abriu a aplicação compilada com PostgreSQL em loopback e dados fictícios. Na Loja, antes da autorização não houve lote. Depois da autorização, vitrine, fechamento e coleção foram atribuídos a automação identificada. O painel e o CSV exibiram duas repetições por classe na amostra de P006. Um exemplo por classe produziu cinco aberturas na comparação e quatro no agregado geral, excluindo o teste.
- Conferidos filtros, navegação por teclado, modos claro e escuro em 320, 390, 768 e 1.440 px, acesso por post, bloqueio de visitante e de exportação por membro comum. Separadamente, o cartão de agenda de seis modelos foi ensaiado com toque a 390 px e Enter a 1.366 px com respostas simuladas. A classificação foi WebDriver em todos os lotes do cartão.
- A revisão por modelo valida o contrato. Não houve visita autenticada a cada tela ou exercício de cada estado da aplicação. As classes humanas dos ensaios foram simuladas. A comparação em tráfego orgânico e a calibração dos falsos positivos continuam pendentes.

### Reproduzir

Na aplicação, utilize a fila local para `npm test`, `npm run typecheck`, `npm run check:navigation`, `npm run check:actions` e ESLint nos arquivos alterados. Para o recorte de classificação use `node --test --test-concurrency=1 tests/traffic.test.mjs tests/pilot-observer.test.mjs` também na fila. O teste de persistência versionado usa PGlite descartável. A compilação local usou `APOGEE_LOCAL_PREVIEW=1` e `npm run build` com configurações fictícias. Os ensaios adicionais de navegador e da matriz por post foram feitos em ambiente temporário. Na raiz, confira `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e `git diff --check`.

O teste de integridade de Make It Fly comparava a folha inteira à versão anterior a `1b649830`. O CSS da revisão ativa `278ae843` contém exatamente a folha original e duas regras da [grade de 28/12](../design/expansao-grade-apogee-2026-12-28.md). Em `tests/deployment-isolation.test.mjs`, o teste confere o hash original e os bytes adicionais separadamente. O CSS foi preservado. O Chrome confirmou o redirecionamento 307 de `/makeitfly` para `/comunidade` e o alinhamento das regras arquivadas em uma amostra HTML isolada nas quatro larguras.

### Procedimento de implantação e reversão

1. Verificar a revisão da aplicação, os esquemas de v1 a v4 e o estado das migrações anteriores. Em produção, os dois scripts deste P0 já foram aplicados em 30/12/2026. Não os repetir. Com autorização para banco, aplicar [behavior-interactions.sql](../../make-it-fly-current/sql/behavior-interactions.sql) uma vez se ainda pendente e, depois, [behavior-traffic.sql](../../make-it-fly-current/sql/behavior-traffic.sql). As tabelas copiam os limites do esquema no instante da criação. Mudanças futuras de contrato também devem atualizar os espelhos.
2. Após autorização da versão, conferir o build, a saúde e a configuração de cada série. Habilitar `APOGEE_TRAFFIC_ENABLED=true` somente com o esquema pronto. O web aceita o arquivo privado opcional `/opt/apogee-site/secrets/trafego-agregado.env` com permissão 600. O caminho pode ser definido por `APOGEE_TRAFFIC_ENV_FILE`. Se forem executados testes identificados, manter a chave aleatória de pelo menos 32 caracteres exclusivamente no servidor e no executor confiável. Nunca incluí-la no frontend, em links ou nos relatórios.
3. Conferir após a ativação os totais agregados em dias completos, com recortes por página e dispositivo. Comparar a soma das quatro classes externas com o total geral no mesmo intervalo, antes do corte de baixo volume e sem os testes. Inspecionar separadamente os inconclusivos e a automação suspeita. Avaliar com amostras controladas antes de tomar decisões sobre conversão.
4. Para desativar a classificação, voltar `APOGEE_TRAFFIC_ENABLED` para `false` e validar a coleta original. O painel de tráfego fica indisponível e os contadores ficam preservados. Em eventual reversão do P0 dos calendários, observar a compatibilidade com os novos eventos.

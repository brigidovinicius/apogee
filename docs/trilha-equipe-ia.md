# Crie sua equipe de funcionários IA

A trilha usa a tabela de progresso 0035. A compra avulsa usa também a tabela de compras 0033 e as configurações de [produtos avulsos](produtos-avulsos.md). A presença do conteúdo na trilha por si só não abre as vendas.

## Configuração do Grok Bot em nove passos

O [capítulo 2](/membros/trilha/implementacao?capitulo=2) abre **Crie sua equipe de funcionários IA** no primeiro módulo ou no último que o aluno estudou. Os endereços com `?modulo=equipe` e `?material=equipe` também retomam o curso. Acrescentar `-1`, `-2` ou `-3` abre o módulo indicado. O índice da trilha resume o progresso de quem já começou.

Cada módulo tem três passos. Os botões de instalação e do Big Boss abrem em outra aba. Cabe ao aluno revisar o pedido na ferramenta antes de executar qualquer ação.

1. **Instalação** orienta a baixar o Grok Bot, verificar o acesso da conta e abrir o Big Boss.
2. **Configuração** propõe uma tarefa, a criação do agente e a revisão das permissões. Há instruções para copiar e preencher.
3. **Validação** pede um teste com dados fictícios, uma nova tentativa com um dado ausente e a confirmação de que o agente manteve a configuração.

**[Leitura contínua](/membros/trilha/implementacao?capitulo=2&modo=leitura#modulo)** reúne os nove passos. **[Apresentar tudo](/membros/trilha/implementacao?capitulo=2&modo=slides#modulo)** mostra um por vez. O modo de apresentação aceita as setas, Page Up, Page Down, Home, End e F para tela cheia. Esses modos não alteram o progresso do aluno.

Cada marcação na aula confirma um passo. Para concluir o setup, o aluno confirma os nove. O servidor salva o passo atual, três confirmações e a data da interação por módulo na chave `exercises.setup` de `member_team_progress`. Um relógio independente protege as marcações contra respostas antigas. O servidor não armazena aqui os dados que o aluno preenche no Grok. O conteúdo do curso fica em `setup-program.ts` no servidor e só é entregue após a validação de acesso.

## Apresentação separada do evento Out of Office

O [visor do apresentador](/membros/trilha/implementacao?capitulo=2&modo=evento#modulo) conserva o material original de 18/12 e exige autorização. A aula de setup não carrega esse documento.

O arquivo 3 original permanece íntegro. O visor usa o mesmo HTML, as animações, fontes e imagens, e acrescenta controles de apresentação. SHA-256 `2f309c99d6e2c2355d0a6171239351fddf75e925d74e6795be16911b4715509d`. O documento fica fora de `public/`. A rota `/api/membros/trilha/equipe/apresentacao?exibir=1` verifica o acesso, desabilita o cache e isola o documento por CSP e sandbox, sem acesso à conta do membro. O endereço anterior sem o parâmetro mantém a resposta em texto para abas antigas.

A conclusão da apresentação usa a chave `presentation` de `exercises` no registro 1, com relógio independente. Abrir ou concluir a apresentação preserva a ordem de retomada e a conclusão dos três módulos. O visor não salva o slide atual.

### Controles do evento

O evento abre na capa. Na leitura, **Apresentar slides** seleciona o trecho visível e solicita tela cheia. **Leitura** volta ao mesmo trecho.

- **S** alterna a leitura e os slides. **F** alterna a tela cheia.
- As setas, Page Up e Page Down controlam a sequência. Home leva à capa e End abre as referências. No celular, deslize na horizontal para mudar de slide.
- O menu numérico permite ir a qualquer um dos 35 slides. A barra reaparece ao mover o ponteiro ou tocar no documento. A seção “A viagem inteira” começa no 21.
- O HTML 3 continua íntegro. Só os modos `leitura` e `slides` usam a camada de projeção. A leitura ampliada usa 92% da largura em uma tela de 1920 px e corpo de 30,5 px nos cartões de viagem. No modo de slides, o conteúdo se ajusta à altura e largura disponíveis.
- A função `projection` monta o visor depois da autorização. Os controles e os textos vêm antes das fotos e ícones repetidos. O documento isolado só comunica ao site a mudança de modo e o pedido de tela cheia. Nenhum dado de conta vai para o documento.
- Se o HTML base mudar, revisar as divisões em `out-of-office-player.html`, principalmente os grupos numerados em `allSlides` e `lessons`. Validar na tela de 1920 por 1024 px e em tela menor, incluindo a alternância de modo no meio dos casos, o diagrama, as três abas e a navegação com um passador.

### Mesas do evento de 18/12

O botão **QR** e a tecla **Q** mostram ou fecham o código na leitura e na apresentação completas do membro enquanto o convite estiver válido. A capa é a primeira tela. Os slides de cada aula e a página do convidado não exibem o código.

Até 23h59 de 18/12/2026, no horário de Brasília, o convite em `/sala/[convite]` exige uma conta ativa da Apogee. Uma conta gratuita basta. Quem ainda não entrou é direcionado à entrada, com opção de cadastro e retorno à apresentação. A página do convidado não repete a tela do QR e não concede acesso a nenhuma das trilhas, ao curso, às práticas ou aos arquivos privados. Alunos e assinantes conservam seus direitos normais. Cada aparelho navega de forma independente, sem sincronizar o progresso com a conta.

O servidor valida o resumo SHA-256 do convite e a hora de encerramento a cada abertura. Convites incorretos recebem 404 e o convite vencido recebe 410. A partir da meia-noite o servidor também deixa de enviar o código aos membros. Quem já tiver o documento carregado ou salvo poderá continuar lendo a cópia. Os exercícios e demais páginas conservam a autorização normal da trilha.

## Cadernos da compra avulsa

O botão **Materiais da compra** na sala privada abre os cadernos anteriores. Eles mantêm o acesso de compradores, assinantes autorizados e administradores às práticas e aos agentes previstos na oferta. Os cadernos têm navegação e progresso próprios, fora do curso guiado, da leitura e dos slides de setup. “Começar curso” leva ao curso guiado e “Meu curso” volta à sala. O índice de Educação e o de Implementação abrem diretamente o capítulo para esses compradores. Os demais capítulos e recursos anuais conservam as próprias regras de acesso. A leitura, as práticas e a conclusão funcionam sem gravações, sem um plano do Grok e sem carregar conteúdo do Cursor. O uso das ferramentas externas depende do provedor e das permissões do aluno.

| Endereço após `/membros/trilha/implementacao` | Conteúdo |
| --- | --- |
| `?caderno=equipe-1#modulo` | Chat, criação de software, agentes, componentes, ciclo, congresso, 13 marcos históricos, dois modelos de equipe, oito meses de dados, limites, sete recomendações e 18 referências. |
| `?caderno=equipe-2#modulo` | 17 práticas básicas, 15 intermediárias e 8 avançadas. Os 39 horários abrem o tutorial de referência no trecho indicado. B2 não tem minuto na fonte. Cinco gerentes e seus especialistas, cinco links de apoio e acesso ao Big Boss. |
| `?caderno=equipe-3#modulo` | 27 agentes distribuídos em seis áreas e cinco conectores para criação de conteúdo. Cada função inclui uma simulação com dados fictícios, ferramentas, frequência ou evento, entrega e limites. |

O servidor registra a posição de leitura, o avanço e a conclusão por conta e módulo em `member_team_progress` após a migração 0035. O direito é conferido em cada nova gravação. Uma compra avulsa estornada deixa de autorizar a leitura e a gravação, sem apagar o progresso. O curso não envia prompts ao Grok nem aciona serviços de terceiros. A pessoa escolhe o que copiar e quando abrir os links.

## Origem editorial

A [visão geral enviada em 16/12/2026](https://curso-grok-bot-visao-geral-para-o-vini-xevt.pages.grok.bot/) orientou a adaptação. Os exercícios, os dados de teste e os prompts foram escritos para a trilha. O texto não depende de transcrições. A visão geral registra a aprovação visual do primeiro módulo pela Rosa às 04h50. Os três cadernos complementares levam ao login do Cursor, portanto textos exclusivos desses cadernos não foram conferidos. Os links ficam aqui para a revisão editorial.

- [Módulo 1 · A era dos agentes](https://cursor.com/canvas/store-a2eea0fe-7181-4cb6-b508-f622220eedfc/b5345d0e-6b6f-4c99-8e91-c4e67e151bed)
- [Módulo 2 · Grok Bot do básico ao avançado](https://cursor.com/canvas/store-a2eea0fe-7181-4cb6-b508-f622220eedfc/b46df002-ca94-410d-90ae-5f5242774163)
- [Módulo 3 · Casos de uso](https://cursor.com/canvas/store-a2eea0fe-7181-4cb6-b508-f622220eedfc/69e97369-5ffc-42df-988f-ea3637b40cfc)

## Quando chegarem os vídeos

Em `/admin/cursos`, siga o [procedimento da biblioteca privada](curso-avulso-operacao.md). Selecione o módulo 1, 2 ou 3, a posição e o título. Envie o MP4, a legenda WebVTT e os materiais da aula. Para revisão, desmarque **Aula pronta para compradores** e use a prévia administrativa. Confira áudio, legenda, reprodução, avanço e anexos.

Depois da aprovação da Rosa, **Incluir também na Trilha de Implementação** permite que a aula pronta apareça no módulo escolhido. Uma aula pronta fica disponível aos compradores elegíveis. A opção adicional inclui também os assinantes anuais na trilha. Aulas antigas sem essa opção continuam exclusivas da sala avulsa. A autorização é validada novamente para cada arquivo e intervalo de vídeo. Para retirar só da trilha, desmarque a opção adicional. Para voltar a rascunho, desmarque a opção de aula pronta. Nenhuma retirada apaga a aula escrita ou altera o progresso.

### Roteiro de produção

O registro da Rosa às 06h36 de Brasília em 16/12 informa que o padrão foi revisto às 05h45, as quatro skills foram criadas às 05h48 e o agente de edição confirmou o padrão. Naquele registro o material bruto ainda não tinha chegado e nenhuma aula estava editada. O material já virá com a fala cortada. Preserve os cortes. A referência fixa de Tay Dantas foi substituída.

| Momento | Montagem |
| --- | --- |
| Abertura ou mudança de assunto | Entrada em corte seco com Rosa ocupando a tela inteira. |
| Conceito | Rosa à esquerda em recorte quadrado de cantos bem arredondados. À direita, fundo escuro, tópico e número quando aplicável. Destacar uma frase curta ou um dado. |
| Sequência, linha do tempo ou gráfico | Informação à esquerda sobre grade clara e fina. Rosa à direita em recorte vertical arredondado. Destacar os termos centrais com letras grandes. |
| Demonstração | Tela gravada com cantos arredondados e Rosa em miniatura no canto inferior esquerdo. Aproximar apenas o trecho mencionado. |

A skill de montagem coordena as três especialidades abaixo. As referências principais são [Vagner Mazzeo](https://youtu.be/9PEVcRB-D54) e [Rafa Voss](https://youtu.be/aAEe9Ua8oyc). [Charlie Chang](https://youtu.be/q1IwR88mhaA), base inicial indicada por Rosa, e [Deborah Folloni](https://youtu.be/WM4GLz1fiJ8), referência da linha do tempo, ficam para consulta.

1. **Gráficos.** Sincronizar cada elemento com a fala. Usar entradas curtas em deslocamento ou escala como nas demonstrações de Vagner. Seguir Rafa nas frases reveladas palavra por palavra, traçados de setas, linhas tracejadas e marcas de verificação sucessivas.
2. **Destaque de tela.** Aproximar suavemente o menu ou botão citado e depois voltar ao enquadramento aberto. Usar cursor ou destaque breve quando necessário.
3. **Transições.** Trocar a composição em corte seco no ponto indicado pela fala. Reservar o desfoque para a passagem entre câmera e gráfico. Evitar giros e efeitos longos.

Usar Tinta, Cobalto, Creme, Céu, Sky e Areia da Apogee. Limitar o amarelo a 3%. Aplicar Inter e reservar Pinyon Script para uma palavra. Manter as fotografias sem filtro ou degradê. Os destaques gráficos usam frases breves. A legenda de acessibilidade segue no arquivo separado.

## Validação local em 16/12/2026

A leitura usa a hierarquia, a tipografia e os temas da área de membros. O índice acompanha a página em telas largas e se move para antes do texto em telas estreitas. Os tópicos, fontes e roteiros podem ser expandidos pelo teclado. A seção de mídia só aparece se houver uma aula pronta selecionada para o módulo.

- A comparação com a visão geral localizou os 28 endereços citados no conjunto de aulas e notas de produção. Também conferimos os 27 nomes de agentes e a sequência dos 40 registros de tempo, incluindo a ausência do horário B2. Não verificamos acesso individual a todos os sites de terceiros.
- `npm test` na fila do Mac concluiu 1.039 testes sem falhas nem itens ignorados. Após o ajuste de leitura em telas estreitas e dos textos dos agentes, repetimos os 29 testes de `member-experience`, `course-library`, `course-material` e `product-sales` com `node --test --test-concurrency=1` na fila. Todos passaram.
- `npm run typecheck`, `npm run lint --` nos arquivos alterados e `APOGEE_LOCAL_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=2304 npm run build` concluídos. A compilação gerou as 66 páginas estáticas e preservou a rota dinâmica da trilha.
- `python3 -B scripts/check-design.py` na raiz registrou cinco achados conhecidos, nenhum novo e nenhum erro de tokens. `git diff --check` sem irregularidades.
- Prévia isolada dos componentes do capítulo com dados fictícios, sem servidor. Testamos no Chrome em 320, 390, 768, 1024 e 1440 px nos dois temas e com movimento reduzido. Conferimos teclado, expansão, navegação, copiar com área de transferência simulada, persistência após recarga, desfazer conclusão e falhas de cópia e de armazenamento.
- Nos testes, a leitura continua quando a biblioteca está vazia ou indisponível. Validamos sessão, acesso, revogação, rascunhos, vídeo com Range, legenda e material com arquivos de teste. Não usamos contas reais, arquivos finais da Rosa, compras, envio de mensagens nem publicação. Este registro não certifica a reprodução das gravações futuras ou o ambiente de produção.

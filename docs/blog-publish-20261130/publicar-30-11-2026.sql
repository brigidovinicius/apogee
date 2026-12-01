-- Publicação das 9 matérias de 30/11/2026 no blog da Apogee.
-- NÃO EXECUTAR sem o ok explícito do Vinicius.
-- Idempotente: ON CONFLICT (slug) DO NOTHING; o evento de auditoria só é
-- gravado para linhas efetivamente inseridas nesta execução.
-- Banco: apogee_membros. Uso sugerido na VPS (com aprovação):
--   docker exec -i apogee-membros-postgres-1 sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d apogee_membros' < publicar-30-11-2026.sql
-- As linhas não têm candidato em blog_worker.candidate, então o gatilho
-- blog_worker.require_post_review deixa passar (mesmo caminho do editor manual).
-- published_at está em 30/11/2026 (BRT, -03). Sem capa (cover_media_id NULL);
-- capas podem ser enviadas depois em /admin/posts.
\set ON_ERROR_STOP on
BEGIN;
-- Mesma ordem de lock do editor (lib/blog/data.ts savePost) e do worker.
SELECT singleton FROM blog_worker.control WHERE singleton = true FOR UPDATE;

WITH ins AS (
  INSERT INTO public.blog_post
    (slug, title, excerpt, body, category, status, featured, seo_title, seo_description, focus_keyword,
     seo_noindex, cover_media_id, video_url, author_id, author_name, published_at, scheduled_at)
  VALUES
  ($apogee$human-md-manifesto-o-que-o-humano-traz-ao-criar-com-ia$apogee$, $apogee$HUMAN.md: o manifesto que lembra o que o humano traz ao criar com IA$apogee$, $apogee$Publicado por Briana (Mazzio) May, o HUMAN.md lista em texto simples o que pessoas trazem para o trabalho criativo com IA. A Apogee adaptou a ideia para builders brasileiros.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

HUMAN.md é um arquivo de texto simples que Briana (Mazzio) May publicou em 28 de abril de 2026 e descreve como um manifesto de trabalho: notas para si mesma, nas palavras dela, e não um artigo de opinião, uma thread ou uma apresentação. O objetivo declarado é registrar o que os humanos realmente trazem para a mesa agora que as máquinas estão muito boas e melhorando a cada dia. [1]

A autora conta que sempre volta à palavra "gosto" e a considera pequena demais: o gosto seria só a superfície de um motor que o modelo não tem. Ainda. Talvez nunca. A partir daí, o texto lista dez tarefas humanas, entre elas quebrar regras de propósito e com um motivo, buscar inspiração em lugares estranhos, defender a pessoa do outro lado do trabalho, projetar para a ressonância emocional em vez da simples correção e experimentar mais do que opinar. [1]

Dois itens tratam diretamente do uso de IA. No sétimo, May afirma que, se o resultado da IA é ruim, a falha é de quem escolheu a ferramenta, escreveu o prompt, aceitou o resultado e o publicou; para ela, a IA não é a grande niveladora, e sim a grande amplificadora. No oitavo, defende que o trabalho está no vaivém e na iteração, e não em gerar uma vez e aceitar a primeira resposta. [1]

O manifesto termina reconhecendo o próprio prazo de validade: segundo a autora, o arquivo estará errado em seis meses, e ela prefere estar especificamente errada a vagamente certa. [1]

A Apogee escreveu uma versão em português, inspirada no original e voltada à comunidade brasileira de builders que usa IA para tirar ideias do papel. O texto parte da mesma premissa, a IA não substitui quem constrói, ela amplifica, e organiza dez princípios próprios, como ter uma opinião e defendê-la, publicar projetos imperfeitos, revisar antes de publicar, tratar o modelo como parceiro de rascunho e desenhar e construir. Ele pede que o uso de IA no processo seja informado e afirma que a responsabilidade não some porque uma ferramenta ajudou. [2]

A versão da Apogee também se declara provisória: segundo o documento, a Apogee vai mudar de ideia sobre metade dessas coisas nos próximos meses. Tudo bem. Manifesto não é contrato, é conversa em andamento. [2]

Os dois textos são manifestos, não normas técnicas. Uma referência independente ajuda a separar convicção de prática: em 2019, pesquisadores da Microsoft reuniram mais de 150 recomendações de design e as condensaram em 18 diretrizes para a interação entre pessoas e sistemas de IA, como deixar claro o que o sistema consegue fazer, facilitar a correção quando ele erra e explicar por que agiu como agiu. Os autores ressalvam que as diretrizes não devem ser usadas como simples checklist. A pesquisa trata de interfaces de produtos e é anterior ao HUMAN.md; ela não confirma as teses do manifesto, mas mostra que controle e correção pelo usuário também preocupam quem projeta esses sistemas. [3]

Fontes:
[1] HUMAN.md — Briana (Mazzio) May — https://www.human-md.ai/ (2026-04-28) · consulta em 30/11/2026
[2] HUMAN.md | Apogee — https://github.com/brigidovinicius/apogee/blob/main/make-it-fly-current/public/HUMAN.md (data de publicação não informada) · consulta em 30/11/2026
[3] Guidelines for human-AI interaction design | Microsoft Research — https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/ (2019-02-01) · consulta em 30/11/2026$apogee$,
   'tecnologia', 'published', false, $apogee$HUMAN.md: o que é o manifesto sobre criar com IA$apogee$, $apogee$Entenda o HUMAN.md, manifesto de Briana (Mazzio) May sobre o papel humano no trabalho com IA, e a versão em português da comunidade Apogee.$apogee$, $apogee$HUMAN.md$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 18:00:00-03', NULL),
  ($apogee$como-o-dns-transforma-nomes-de-dominio-em-enderecos-ip$apogee$, $apogee$Como o DNS transforma nomes de domínio em endereços IP$apogee$, $apogee$O DNS é um sistema hierárquico e descentralizado que associa nomes de domínio a recursos como endereços IP. Resolvedores, servidores de nomes e cache dividem o trabalho.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

O DNS (Domain Name System) é um sistema de nomes hierárquico e descentralizado para recursos conectados à internet. Ele mantém uma lista de nomes de domínio e dos recursos associados a eles, como endereços IP. Sua função mais conhecida é traduzir um nome fácil de lembrar, como mozilla.org, para um endereço numérico, processo chamado de consulta DNS. A consulta reversa faz o caminho oposto: parte do IP para descobrir o nome. [1]

A especificação clássica do sistema, a RFC 1034, de 1987, divide o DNS em três componentes. O primeiro é o espaço de nomes, organizado como uma árvore, com registros de recursos associados a cada nome. O segundo são os servidores de nomes, programas que guardam informações sobre partes dessa árvore. O terceiro são os resolvedores, programas que buscam essas informações em nome de quem fez a pergunta. [2]

Em geral, um servidor de nomes tem informação completa apenas sobre um subconjunto do espaço de nomes e guarda indicações de outros servidores para o restante. Quando tem a informação completa de uma parte, ele é a autoridade sobre ela. Essas informações são organizadas em zonas, que podem ser distribuídas a vários servidores para oferecer redundância. O resolvedor, por sua vez, responde diretamente quando pode ou segue as indicações até outros servidores. [2]

No topo da árvore está a zona raiz, formada principalmente pelas delegações dos domínios de primeiro nível, como .edu ou .in. A IANA é responsável por designar os gestores desses domínios, registrar os dados técnicos de delegação na zona raiz e publicar o registro público dessas informações. [3]

Para não repetir a mesma consulta a todo momento, os registros podem ficar em cache. Cada registro tem um TTL (time to live), o limite de tempo em que pode permanecer armazenado. O valor é definido pelo administrador da zona: um TTL zero impede o cache. A RFC prevê que se pode reduzir o TTL antes de uma mudança, para diminuir inconsistências, e aumentá-lo de novo depois. [2]

Esses são os fundamentos descritos na especificação original e nas páginas de referência. Extensões posteriores, como as informações de segurança DNSSEC publicadas para a zona raiz, acrescentam mecanismos ao sistema. [3]

Fontes:
[1] DNS - MDN Web Docs Glossary — https://developer.mozilla.org/en-US/docs/Glossary/DNS (data de publicação não informada) · consulta em 30/11/2026
[2] RFC 1034: Domain names - concepts and facilities — https://www.rfc-editor.org/rfc/rfc1034 (data de publicação não informada) · consulta em 30/11/2026
[3] Root Zone Management | IANA — https://www.iana.org/domains/root (data de publicação não informada) · consulta em 30/11/2026$apogee$,
   'tecnologia', 'published', false, $apogee$DNS: como nomes de domínio viram endereços IP$apogee$, $apogee$Entenda como o DNS organiza nomes em uma árvore, o papel de resolvedores e servidores de nomes, a zona raiz e por que o TTL controla o cache.$apogee$, $apogee$DNS$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 09:00:00-03', NULL),
  ($apogee$pix-automatico-como-funcionam-as-cobrancas-recorrentes$apogee$, $apogee$Pix Automático: como funcionam as cobranças recorrentes para empresas e clientes$apogee$, $apogee$Com início previsto para 16 de junho de 2025, o Pix Automático permite autorizar uma única vez cobranças recorrentes. Veja o fluxo, os controles do pagador e as exigências para quem recebe.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

O Pix Automático é a modalidade do Pix criada pelo Banco Central para pagamentos recorrentes, como contas de energia, água e telefone, mensalidades escolares e de academias e serviços de streaming. O pagador autoriza uma única vez e não precisa fazer um novo pagamento a cada cobrança. A modalidade tinha início previsto para 16 de junho de 2025. [1]

O fluxo tem etapas definidas. A empresa oferece o Pix Automático como forma de pagamento; o pagador autoriza e define regras, como o valor máximo de cada cobrança e se vai usar ou não uma linha de crédito. Nos dias anteriores ao vencimento, a empresa envia a cobrança ao banco do pagador, que agenda o pagamento e avisa o cliente. No dia combinado, o banco efetiva o pagamento conforme a autorização. [1] [2]

O pagador mantém o controle pelo aplicativo do banco. Segundo o Banco Central, é possível cancelar a autorização a qualquer momento, limitar o valor de cada cobrança, escolher se quer receber as notificações de agendamento, consultar o histórico e gerenciar um limite exclusivo para a modalidade, que não afeta o limite do Pix usado em outras transações. [1]

A autorização pode chegar de diferentes formas: por uma notificação enviada ao aplicativo do banco do pagador, pelo site da empresa, que redireciona o cliente ao app da conta, ou pela leitura de um QR Code ou Pix Copia e Cola, combinada ou não a um pagamento imediato. Há também a opção de oferecer o serviço pela infraestrutura do Open Finance. [1]

Para quem recebe, há exigências. Apenas empresas idôneas e com CNPJ ativo há pelo menos seis meses podem oferecer o Pix Automático. A modalidade não tem tarifa para os pagadores, mas as empresas recebedoras podem ser tarifadas, e os valores devem ser consultados com o prestador de serviços de pagamento. O Banco Central aponta como possíveis vantagens a ampliação da base de clientes, a diversificação das formas de pagamento e o potencial de reduzir a inadimplência. [1]

A diferença em relação ao débito automático está no arranjo: o débito automático exige um convênio entre a empresa e a instituição financeira e costuma operar só em dias úteis, enquanto o Pix Automático dispensa esse convênio e funciona todos os dias. [2]

Em caso de cobrança indevida, o ressarcimento é solicitado pelo Mecanismo Especial de Devolução (MED). A devolução é obrigatória quando houver erro do banco na gestão da autorização; em casos de fraude ou golpe, valem as regras gerais do MED, que dependem da análise dos dois bancos e de saldo na conta do recebedor. [1]

Fontes:
[1] Pix Automático começa a valer em 16 de junho. Entenda como funciona — Agência Gov — https://agenciagov.ebc.com.br/noticias/202506/pix-automatico-chega-em-16-de-junho (2025-06-04) · consulta em 30/11/2026
[2] O que é Pix Automático e como funciona no seu dia a dia? | Sicredi — https://www.sicredi.com.br/site/blog/pix/o-que-e-pix-automatico/ (data de publicação não informada) · consulta em 30/11/2026$apogee$,
   'empreendedorismo', 'published', false, $apogee$Pix Automático: como funciona para empresas e clientes$apogee$, $apogee$Entenda o fluxo do Pix Automático, os controles do pagador, as regras para empresas recebedoras e a diferença em relação ao débito automático.$apogee$, $apogee$Pix Automático$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 10:00:00-03', NULL),
  ($apogee$por-que-as-auroras-acontecem-e-o-que-define-suas-cores$apogee$, $apogee$Por que as auroras acontecem e o que define suas cores$apogee$, $apogee$Auroras surgem quando partículas energizadas colidem com gases da alta atmosfera. O tipo de gás e a altitude da colisão explicam o verde, o vermelho, o azul e o rosa.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

As auroras, boreal no hemisfério norte e austral no hemisfério sul, fazem parte do clima espacial, a interação entre partículas e magnetismo do Sol e da Terra. O Sol emite continuamente um fluxo de partículas carregadas, o vento solar. Ao chegar à Terra, ele interage com o escudo magnético do planeta e deposita energia ali: quando essa energia é liberada, boa parte dela atinge a atmosfera e produz as auroras. [2]

Segundo o centro de previsão do clima espacial da NOAA, o brilho resulta principalmente de elétrons que colidem com a alta atmosfera; os prótons causam auroras fracas e difusas, difíceis de ver a olho nu. Os elétrons acelerados seguem o campo magnético até as regiões polares e se chocam com átomos e moléculas de oxigênio e nitrogênio. A energia transferida excita esses gases, que, ao voltar ao estado anterior, emitem luz, de forma parecida com uma lâmpada de neon. A aurora costuma se formar entre 80 e 500 km de altitude. [1]

O campo magnético faz as auroras se organizarem em dois ovais, aproximadamente centrados nos polos magnéticos. A melhor faixa de observação fica entre cerca de 60 e 75 graus de latitude, onde o fenômeno aparece em mais da metade das noites do ano. Em grandes tempestades geomagnéticas, os ovais se expandem e a aurora pode ser vista em regiões como os Estados Unidos, a Europa e a Ásia. O céu precisa estar escuro e sem nuvens; no verão das latitudes polares, o sol da meia-noite impede a observação. [1]

A cor depende do gás atingido e da altitude. De acordo com a NASA, o oxigênio produz vermelho acima de cerca de 200 km e verde entre 100 e 200 km. O nitrogênio, na faixa de 100 a 200 km, brilha em azul; abaixo de cerca de 100 km, dá à borda inferior da aurora um tom entre roxo avermelhado e rosa. Quando essas emissões se misturam, a aurora pode parecer roxa, rosa ou até branca. [2]

As formas também mudam ao longo da noite. Muitas vezes a aurora aparece como raios altos que lembram uma cortina; à noite, eles podem formar arcos de horizonte a horizonte, que perto da meia-noite começam a se torcer e podem tomar o céu inteiro: o auge de uma subtempestade auroral. De madrugada, surgem manchas difusas que piscam por horas e somem com o nascer do sol. [1]

Para estudar o fenômeno, cientistas combinam magnetômetros, radares e câmeras de campo amplo em solo, balões, foguetes de sondagem, que alcançam de 50 a 1.200 km de altitude, e espaçonaves. Missões também já registraram auroras em Júpiter, Saturno, Marte e Vênus. As fontes consultadas descrevem a visibilidade em altas latitudes e em grandes tempestades, mas não tratam de previsões para o Brasil. [1] [2]

Fontes:
[1] Aurora | NOAA / NWS Space Weather Prediction Center — https://www.swpc.noaa.gov/phenomena/aurora (data de publicação não informada) · consulta em 30/11/2026
[2] Auroras - NASA Science — https://science.nasa.gov/sun/auroras/ (data de publicação não informada) · consulta em 30/11/2026$apogee$,
   'ciencias', 'published', false, $apogee$Auroras: por que acontecem e o que define as cores$apogee$, $apogee$Veja como o vento solar e o campo magnético da Terra produzem as auroras, onde elas são mais visíveis e por que oxigênio e nitrogênio geram cores diferentes.$apogee$, $apogee$auroras$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 11:00:00-03', NULL),
  ($apogee$cnpj-alfanumerico-o-que-muda-com-letras-no-numero-das-novas-empresas$apogee$, $apogee$CNPJ alfanumérico: o que muda com letras no número das novas empresas$apogee$, $apogee$Segundo a Receita Federal, o CNPJ com letras e números é atribuído a partir de julho de 2026 apenas a novas inscrições. Os números existentes continuam válidos, mas sistemas que validam o cadastro precisam aceitar o novo formato.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

A Receita Federal mudou o formato do Cadastro Nacional da Pessoa Jurídica (CNPJ) para incluir letras e números. A alteração foi definida pela Instrução Normativa RFB nº 2.229, de 15 de outubro de 2024, em resposta à crescente demanda por novos números e ao esgotamento iminente das combinações disponíveis. [1] [2]

O número continua com 14 posições. As oito primeiras formam a raiz e passam a aceitar letras e números; as quatro seguintes indicam a ordem do estabelecimento e também são alfanuméricas. As duas últimas, os dígitos verificadores, continuam numéricas. [1]

A mudança vale apenas para novas inscrições, a partir de julho de 2026. Os CNPJs já existentes não sofrem alteração: continuam válidos, com os mesmos dígitos verificadores. [1] [2]

O cálculo do dígito verificador segue usando o módulo 11, mas cada caractere passa a ser convertido pelo valor do seu código na tabela ASCII menos 48. Assim, os algarismos mantêm seus valores e as letras recebem números próprios: A vale 17, B vale 18, C vale 19, e assim por diante. [1]

O cronograma publicado pela Receita previa a base do CNPJ disponível apenas para consultas das 21h de 23 de julho de 2026 até as 7h de 25 de julho, quando ficaria totalmente indisponível para a etapa final da migração. Os sistemas entrariam em produção às 7h de 27 de julho, e o primeiro CNPJ alfanumérico seria implementado em 31 de julho de 2026. [2]

Para empresas, a consequência prática está nos sistemas. Cadastros, formulários e bancos de dados precisam passar a aceitar letras nas 12 primeiras posições e usar a nova rotina do dígito verificador. A Receita afirma que a mudança busca garantir a disponibilidade de números sem causar impactos técnicos significativos para a sociedade: a adaptação de cada sistema, porém, depende de quem o mantém. [1]

Fontes:
[1] CNPJ terá letras e números a partir de julho de 2026 — Receita Federal — https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2024/outubro/cnpj-tera-letras-e-numeros-a-partir-de-julho-de-2026 (2024-10-16) · consulta em 30/11/2026
[2] CNPJ Alfanumérico — Receita Federal — https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/cnpj-alfanumerico (data de publicação não informada) · consulta em 30/11/2026$apogee$,
   'empreendedorismo', 'published', false, $apogee$CNPJ alfanumérico: formato, cronograma e impacto$apogee$, $apogee$Entenda o CNPJ alfanumérico da Receita Federal: as 14 posições, o novo cálculo do dígito verificador, o cronograma de julho de 2026 e quem é afetado.$apogee$, $apogee$CNPJ alfanumérico$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 12:00:00-03', NULL),
  ($apogee$autenticacao-multifator-por-que-a-senha-sozinha-nao-basta$apogee$, $apogee$Autenticação multifator: por que a senha sozinha não basta e quais métodos protegem mais$apogee$, $apogee$A autenticação multifator exige dois ou mais fatores para liberar um acesso. A CISA, agência de cibersegurança dos EUA, ordena os métodos do mais ao menos seguro e recomenda opções resistentes a phishing.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

Senhas fortes ajudam, mas sozinhas já não bastam para proteger contas e sistemas. A autenticação multifator (MFA), também chamada de verificação em duas etapas ou 2FA, exige dois ou mais meios de comprovar a identidade antes de liberar o acesso. [1] [2]

Esses meios costumam ser divididos em três tipos de fator: algo que você sabe, como uma senha ou um PIN; algo que você tem, como um aplicativo autenticador ou um código no celular; e algo que você é, como a impressão digital ou o rosto. A lógica é simples: mesmo que alguém descubra um fator, como a senha, ainda não consegue cumprir o segundo requisito. [1]

Nem todo método oferece a mesma proteção. A CISA, agência de cibersegurança e infraestrutura dos Estados Unidos, lista as principais opções da mais para a menos segura: chave de segurança física; aplicativo autenticador com correspondência de números; aplicativo que gera um código novo a cada 30 segundos; biometria, geralmente ligada a um dispositivo e mais indicada em combinação com outro método; e código enviado por SMS ou e-mail, o mais familiar e também o mais fraco. [2]

A agência recomenda buscar métodos resistentes a phishing. Segundo a CISA, a única autenticação desse tipo amplamente disponível é a baseada em FIDO/WebAuthn, que bloqueia a tentativa quando a pessoa é induzida a entrar em um site falso. Quando isso ainda não é possível, a correspondência de números ajuda a barrar ataques de bombardeio de notificações e golpes baseados em SMS. Ainda assim, qualquer MFA é melhor do que nenhuma. [1]

Para empresas, a orientação é exigir MFA sempre que possível, em sistemas como e-mail, armazenamento de arquivos e acesso remoto, começando pelas contas de administrador e por quem lida com dados sensíveis. Todo acesso remoto à rede e todo acesso privilegiado devem exigir o segundo fator, e a equipe precisa entender por que o passo extra protege a empresa e os clientes. [2]

As recomendações vêm de um órgão do governo americano e uma das páginas consultadas está no arquivo da CISA: os princípios, combinar fatores e preferir métodos resistentes a phishing, são gerais, mas os recursos disponíveis variam conforme cada serviço. [1] [2]

Fontes:
[1] More than a Password | CISA — https://www.cisa.gov/MFA (data de publicação não informada) · consulta em 30/11/2026
[2] Require Multifactor Authentication | CISA — https://www.cisa.gov/secure-our-world/require-multifactor-authentication (data de publicação não informada) · consulta em 30/11/2026$apogee$,
   'tecnologia', 'published', false, $apogee$Autenticação multifator: métodos do mais ao menos seguro$apogee$, $apogee$Entenda como a autenticação multifator funciona, por que ela bloqueia o uso de senhas vazadas e quais métodos a CISA considera mais seguros.$apogee$, $apogee$autenticação multifator$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 13:00:00-03', NULL),
  ($apogee$rag-como-a-geracao-aumentada-por-recuperacao-conecta-modelos-a-fontes$apogee$, $apogee$RAG: como a geração aumentada por recuperação conecta modelos de linguagem a fontes externas$apogee$, $apogee$A geração aumentada por recuperação faz um modelo de linguagem consultar uma base de conhecimento antes de responder. A técnica amplia o contexto sem retreinar o modelo, mas depende da qualidade do que é recuperado.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

A geração aumentada por recuperação (RAG, na sigla em inglês) é uma forma de fazer um grande modelo de linguagem consultar uma base de conhecimento confiável, externa aos seus dados de treinamento, antes de gerar uma resposta. Com isso, o modelo pode trabalhar com informações de um domínio específico ou da base interna de uma organização sem precisar ser treinado de novo. [1]

A técnica responde a limitações conhecidas desses modelos. Como os dados de treinamento são fixos, há uma data limite para o que eles sabem; além disso, podem fornecer informações falsas quando não têm uma resposta adequada, oferecer respostas desatualizadas ou genéricas e se confundir quando fontes diferentes usam o mesmo termo para conceitos distintos. [1]

O termo aparece em um artigo de 2020 assinado por Patrick Lewis e coautores, que propôs uma receita geral para a técnica. Os modelos combinavam uma memória paramétrica, um modelo seq2seq pré-treinado, com uma memória não paramétrica: um índice vetorial denso da Wikipédia, acessado por um recuperador neural. Nos testes dos autores, os modelos RAG estabeleceram o estado da arte em três tarefas de perguntas e respostas de domínio aberto e geraram textos mais específicos, diversos e factuais do que um modelo apenas paramétrico. [3]

Na prática, o processo tem duas etapas principais. Primeiro, um sistema de busca consulta dados externos, como páginas, bases de conhecimento e bancos de dados, e pré-processa o que encontrou. Depois, essas informações entram no contexto do modelo, que gera a resposta com base nelas. Muitos sistemas usam bancos de dados vetoriais, que guardam documentos como embeddings e os recuperam por semelhança de significado, às vezes combinando busca semântica e por palavra-chave com um reclassificador de resultados. [2]

Entre os benefícios citados estão o custo menor do que retreinar um modelo, a possibilidade de fornecer dados recentes, a atribuição de fontes, com citações que o usuário pode conferir, e mais controle da equipe sobre o que o modelo consulta, inclusive com restrição de informações sensíveis por nível de autorização. [1]

A RAG reduz, mas não elimina, os erros. A qualidade depende do mecanismo de recuperação: se as informações recuperadas forem irrelevantes, a resposta pode estar fundamentada nos documentos e ainda assim fora do assunto ou incorreta. Por isso, a curadoria da base e a qualidade da busca pesam tanto quanto o modelo escolhido. [2]

Fontes:
[1] What is RAG? - Retrieval-Augmented Generation AI Explained - AWS — https://aws.amazon.com/what-is/retrieval-augmented-generation/ (data de publicação não informada) · consulta em 30/11/2026
[2] What is Retrieval-Augmented Generation (RAG)? | Google Cloud — https://cloud.google.com/use-cases/retrieval-augmented-generation (data de publicação não informada) · consulta em 30/11/2026
[3] Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks | arXiv — https://arxiv.org/abs/2005.11401 (2020-05-22) · consulta em 30/11/2026$apogee$,
   'tecnologia', 'published', false, $apogee$RAG: o que é a geração aumentada por recuperação$apogee$, $apogee$Entenda como a RAG combina busca e modelos de linguagem, de onde veio a técnica, que problemas reduz e por que a recuperação define a qualidade da resposta.$apogee$, $apogee$RAG$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 14:00:00-03', NULL),
  ($apogee$por-que-o-telescopio-james-webb-observa-o-universo-em-infravermelho$apogee$, $apogee$Por que o telescópio James Webb observa o universo em infravermelho$apogee$, $apogee$O James Webb detecta luz infravermelha próxima e média, além do vermelho visível. Essa faixa revela objetos frios, atravessa nuvens de poeira e capta a luz esticada das primeiras galáxias.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

A luz que o olho humano enxerga é uma pequena parte do espectro eletromagnético. Telescópios podem ser projetados para detectar outras faixas e revelar regiões do espaço que, de outro modo, ficariam ocultas. O Telescópio Espacial James Webb detecta o infravermelho próximo e o médio, a luz além da extremidade vermelha do espectro visível. [1]

A primeira razão para observar nessa faixa é que alguns objetos aparecem melhor nela. Corpos frios, que emitem pouca luz visível, como pessoas ou um planeta jovem, ainda emitem infravermelho. Os humanos percebem essa radiação como calor; algumas cobras conseguem "enxergá-la". [1]

A segunda razão é a poeira. A luz visível, de comprimentos de onda curtos, tende a ser desviada por partículas de poeira e tem dificuldade para escapar de uma nebulosa densa. O infravermelho, de comprimentos de onda maiores, atravessa a poeira com mais facilidade. Por isso, instrumentos como os do Webb conseguem estudar objetos dentro de nuvens empoeiradas, como anãs marrons e protoestrelas em formação, revelando um universo de formação de estrelas e planetas que não é visível de outra forma. [1]

A terceira razão está no passado distante. Com a expansão do universo, a luz é esticada em um processo chamado desvio cosmológico para o vermelho: a radiação emitida pelas estrelas em ultravioleta e luz visível chega até nós em comprimentos de onda infravermelhos. Observar essa luz ajuda a investigar as primeiras gerações de estrelas e galáxias e questões como matéria escura, energia escura, buracos negros e a evolução das galáxias. [1]

Segundo a NASA, o Webb é o maior e mais poderoso observatório já enviado ao espaço e atende milhares de astrônomos no mundo. Ele estuda todas as fases da história do universo, dos primeiros brilhos depois do Big Bang à formação de sistemas solares capazes de abrigar vida e à evolução do nosso próprio Sistema Solar. É uma missão conjunta da NASA, da ESA e da agência espacial canadense, com profissionais de 14 países. [2]

As imagens divulgadas mostram esse trabalho em andamento: entre os registros recentes da missão está uma imagem infravermelha de parte da Nebulosa de Carina, uma região de formação de estrelas, captada em 6 de agosto de 2026. [2]

Fontes:
[1] Infrared Astronomy - NASA Science — https://science.nasa.gov/mission/webb/science-overview/science-explainers/infrared-astronomy/ (data de publicação não informada) · consulta em 30/11/2026
[2] James Webb Space Telescope - NASA Science — https://science.nasa.gov/mission/webb/ (data de publicação não informada) · consulta em 30/11/2026$apogee$,
   'ciencias', 'published', false, $apogee$Por que o James Webb observa em infravermelho$apogee$, $apogee$Entenda as três razões pelas quais o James Webb observa em infravermelho: objetos frios, poeira cósmica e o desvio para o vermelho das primeiras galáxias.$apogee$, $apogee$James Webb infravermelho$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 15:00:00-03', NULL),
  ($apogee$lgpd-para-pequenas-empresas-bases-legais-encarregado-e-regime-simplificado$apogee$, $apogee$LGPD para pequenas empresas: bases legais, encarregado e regras do regime simplificado$apogee$, $apogee$Microempresas, MEIs e startups seguem a LGPD, mas têm obrigações flexibilizadas pela ANPD. Veja as bases legais para tratar dados, quando o encarregado é dispensado e o que continua obrigatório.$apogee$,
   $apogee$Artigo explicativo · apuração em 30/11/2026.

A Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709, de 2018) define em que situações dados de pessoas naturais podem ser usados por terceiros e cria mecanismos para proteger os titulares contra usos inadequados. Ela se aplica a pessoas naturais e a pessoas jurídicas de direito público ou privado. [1]

Todo tratamento precisa se apoiar em uma das hipóteses da lei, as chamadas bases legais. O artigo 7º lista dez: consentimento do titular; cumprimento de obrigação legal ou regulatória; execução de políticas públicas pela administração; estudos por órgão de pesquisa; execução de contrato do qual o titular seja parte; exercício regular de direitos em processo judicial, administrativo ou arbitral; proteção da vida; tutela da saúde por profissionais ou serviços de saúde; interesse legítimo do controlador ou de terceiro, salvo quando prevalecerem direitos fundamentais do titular; e proteção do crédito. Dados sensíveis seguem as hipóteses do artigo 11, e a lei vale também para dados de acesso público. [1]

Para se adequar, as organizações precisam mapear e registrar as operações de tratamento, com as bases legais e finalidades de cada uma; adotar medidas técnicas e administrativas de proteção; e manter um canal de contato com os titulares. [1]

Para os agentes de pequeno porte, a ANPD flexibilizou parte dessas obrigações na Resolução CD/ANPD nº 2, de 27 de janeiro de 2022. A categoria inclui microempresas, empresas de pequeno porte, microempreendedores individuais, startups e pessoas jurídicas de direito privado, inclusive sem fins lucrativos. Não pode usar o regime quem realiza tratamento de alto risco, quem tem receita bruta acima dos limites legais de referência e quem pertence a grupo econômico cuja receita global ultrapassa esses limites. [2]

O tratamento é considerado de alto risco quando reúne ao menos um critério geral, larga escala ou possibilidade de afetar significativamente direitos dos titulares, e um específico, como uso de tecnologias emergentes, vigilância de áreas públicas, decisões tomadas unicamente por tratamento automatizado ou uso de dados sensíveis ou de crianças, adolescentes e idosos. [2]

Dentro do regime, a empresa não é obrigada a indicar um encarregado, mas deve oferecer um canal de comunicação com o titular; indicar um encarregado mesmo assim conta como boa prática de governança. A resolução também permite manter o registro das operações de forma simplificada, adotar uma política simplificada de segurança da informação e ter prazo em dobro para atender titulares e para comunicar incidentes de segurança, conforme a regulamentação específica. [2]

A flexibilização não é uma isenção: a própria resolução diz que as bases legais, os princípios e os direitos dos titulares continuam valendo, e a ANPD pode exigir o cumprimento das obrigações dispensadas conforme a natureza, o volume e os riscos das operações. Este texto resume as normas e não substitui orientação jurídica para casos concretos. [2]

Fontes:
[1] Perguntas Frequentes — ANPD — https://www.gov.br/anpd/pt-br/acesso-a-informacao/perguntas-frequentes (data de publicação não informada) · consulta em 30/11/2026
[2] Resolução CD/ANPD nº 2, de 27 de janeiro de 2022 — ANPD — https://www.gov.br/anpd/pt-br/documentos-e-publicacoes/regulamentacoes-da-anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022 (data de publicação não informada) · consulta em 30/11/2026$apogee$,
   'empreendedorismo', 'published', false, $apogee$LGPD para pequenas empresas: o que muda no regime simplificado$apogee$, $apogee$Entenda as bases legais da LGPD, a dispensa de encarregado para agentes de pequeno porte, os prazos em dobro e quem fica fora do regime simplificado da ANPD.$apogee$, $apogee$LGPD para pequenas empresas$apogee$, false, NULL, NULL, NULL, $apogee$Redação Apogee · produção assistida por IA$apogee$, timestamptz '2026-11-30 16:00:00-03', NULL)
  ON CONFLICT (slug) DO NOTHING
  RETURNING id
)
INSERT INTO public.blog_post_event (post_id, actor_id, actor_name, action)
SELECT id, NULL, 'Publicação manual aprovada por Vinicius (script 30/11)', 'publish' FROM ins;

-- Conferência: deve listar as 9 linhas, status published, data 30/11 BRT.
SELECT id, slug, status, category, published_at AT TIME ZONE 'America/Sao_Paulo' AS publicado_brt
FROM public.blog_post
WHERE slug IN ('human-md-manifesto-o-que-o-humano-traz-ao-criar-com-ia', 'como-o-dns-transforma-nomes-de-dominio-em-enderecos-ip', 'pix-automatico-como-funcionam-as-cobrancas-recorrentes', 'por-que-as-auroras-acontecem-e-o-que-define-suas-cores', 'cnpj-alfanumerico-o-que-muda-com-letras-no-numero-das-novas-empresas', 'autenticacao-multifator-por-que-a-senha-sozinha-nao-basta', 'rag-como-a-geracao-aumentada-por-recuperacao-conecta-modelos-a-fontes', 'por-que-o-telescopio-james-webb-observa-o-universo-em-infravermelho', 'lgpd-para-pequenas-empresas-bases-legais-encarregado-e-regime-simplificado')
ORDER BY published_at;

-- Validação: deve haver exatamente 9 linhas com os slugs esperados (inseridas agora
-- ou antes), status='published' e published_at de 30/11/2026 (BRT).
DO $$
DECLARE
  cnt int;
BEGIN
  SELECT count(*)::int INTO cnt
  FROM public.blog_post
  WHERE slug IN ('human-md-manifesto-o-que-o-humano-traz-ao-criar-com-ia', 'como-o-dns-transforma-nomes-de-dominio-em-enderecos-ip', 'pix-automatico-como-funcionam-as-cobrancas-recorrentes', 'por-que-as-auroras-acontecem-e-o-que-define-suas-cores', 'cnpj-alfanumerico-o-que-muda-com-letras-no-numero-das-novas-empresas', 'autenticacao-multifator-por-que-a-senha-sozinha-nao-basta', 'rag-como-a-geracao-aumentada-por-recuperacao-conecta-modelos-a-fontes', 'por-que-o-telescopio-james-webb-observa-o-universo-em-infravermelho', 'lgpd-para-pequenas-empresas-bases-legais-encarregado-e-regime-simplificado')
    AND status = 'published'
    AND date_trunc('day', published_at AT TIME ZONE 'America/Sao_Paulo') = '2026-11-30'::date;

  IF cnt <> 9 THEN
    RAISE EXCEPTION 'Validação falhou: esperadas 9 matérias de 30/11/2026, encontradas %', cnt;
  END IF;
END $$;

COMMIT;

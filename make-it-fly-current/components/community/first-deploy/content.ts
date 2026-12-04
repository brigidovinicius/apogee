export const HOSTINGER_VPS_URL = "https://www.hostinger.com/br/servidor-vps";

export const prdFields = [
  { id: "publico", label: "Público", example: "Tutores de pets que acompanham reforços de vacina" },
  { id: "jornada", label: "Jornada", example: "Cadastrar um pet e registrar a data da vacinação" },
  { id: "aceite", label: "Critério de aceite", example: "Após salvar, a tela mostra a próxima data de reforço" },
  { id: "dados", label: "Dados necessários", example: "Nome do pet, vacina, data de aplicação e intervalo de reforço" },
] as const;

export const tracks = {
  local: {
    name: "Testar localmente",
    description: "Rode a primeira versão no seu computador para testar a jornada antes de contratar infraestrutura.",
    tasks: [
      ["ambiente", "Instalar o ambiente de execução", "Use a documentação oficial da tecnologia indicada para o projeto."],
      ["rodar", "Executar o projeto no computador", "Abra o endereço local indicado pelo servidor da aplicação."],
      ["jornada", "Testar a primeira jornada", "Compare o resultado com o critério de aceite usando dados fictícios."],
    ],
  },
  vps: {
    name: "Avaliar domínio e VPS",
    description: "Compare os custos de domínio e servidor. Para autohospedar, avalie Hostinger KVM 2 com Ubuntu Server LTS. Você pode testar localmente antes de contratar.",
    tasks: [
      ["avaliar", "Avaliar domínio e VPS", "Confira os planos e a renovação do domínio antes de decidir."],
      ["ssh", "Preparar acesso ao servidor", "Use SSH com chaves e confirme que a conta de deploy consegue entrar."],
      ["compose", "Versionar e preparar a aplicação", "Use Git e GitHub, Docker Engine e Docker Compose. Inclua PostgreSQL se o projeto guardar dados persistentes."],
      ["dns", "Apontar o domínio para o servidor", "Crie o registro DNS no provedor do domínio ou na Cloudflare."],
      ["https", "Configurar o Caddy", "Encaminhe o tráfego para a aplicação e confira HTTPS no navegador."],
    ],
  },
  existing: {
    name: "Configurar recursos que já tenho",
    description: "Use o domínio e o servidor que você já administra. Comece confirmando os acessos e a configuração atual.",
    tasks: [
      ["inventario", "Inventariar domínio, DNS e servidor", "Identifique o registrador, o painel DNS e a conta com acesso ao servidor."],
      ["compatibilidade", "Conferir o ambiente", "Confira a versão do ambiente de execução e quais portas estão disponíveis."],
      ["subdominio", "Preparar a URL da aplicação", "Use um subdomínio para a primeira entrega e confira o destino do registro DNS."],
    ],
  },
} as const;

export type Track = keyof typeof tracks;

export const auditTasks = {
  fictitious: ["Testar com dados fictícios", "Passe pela jornada com um cenário esperado, campos vazios e dados inválidos."],
  publicUrl: ["Conferir HTTPS", "Abra a URL pública e confira a conexão HTTPS e eventuais avisos do navegador."],
  persistent: ["Testar backup e restauração", "Gere uma cópia e restaure em um banco ou ambiente de teste separado da aplicação ativa."],
  payments: ["Testar o checkout sem cobrança real", "No sandbox, confira pagamento aprovado, recusado e, se adotado, assíncrono. Se o sistema entrega algo automaticamente, teste a confirmação por webhook e repita um evento para verificar que a entrega não duplica."],
} as const;

export const paymentSteps = [
  "Confirme nome e descrição do produto, valor, moeda, cobrança única ou recorrente e destino depois do pagamento. Se for recorrente, confirme o intervalo, como cancelar e como serão tratados os tributos antes de cobrar.",
  "Use um sandbox da Stripe, que é um ambiente de teste sem cobranças reais. No catálogo do Dashboard, cadastre o produto e um preço de teste. Se já existirem, confirme se correspondem ao que foi aprovado e reaproveite-os.",
  "Para vender com um link, crie um Payment Link com esse preço e confira a página hospedada pela Stripe. Se o checkout fizer parte da aplicação, crie a Checkout Session no servidor usando o preço de teste. Guarde as chaves no ambiente seguro do servidor. Use uma chave restrita às operações necessárias.",
  "Use webhooks para acompanhar o pagamento. Se a aplicação libera acesso ou registra pedidos, valide a assinatura do evento e só faça a entrega depois de confirmar o estado de pagamento. Trate eventos repetidos sem duplicar a entrega. Em assinaturas, acompanhe também renovação, falhas e cancelamento.",
  "Teste sucesso, recusa e retorno ao site com os dados de teste oficiais. Verifique o resultado no Dashboard e na aplicação. Se houver pagamento assíncrono, teste a confirmação posterior e a falha.",
  "Antes de ativar em produção, confirme que a conta está apta a cobrar e revise oferta, preço, moeda, periodicidade, tributos, URLs e webhooks. Com aprovação do responsável, configure produto, preço e checkout no ambiente real, confira que o link ou botão usa a oferta aprovada e só então disponibilize-o.",
] as const;

export const paymentPrompt = `Leia primeiro o PRD e as instruções do meu projeto. Ajude a configurar um checkout Stripe para o produto descrito no PRD. Confirme os dados da oferta comigo antes de criar qualquer registro.

${paymentSteps.map((step, index) => `${index + 1}. ${step}`).join("\n")}

Se você não tiver acesso autorizado ao meu sandbox ou ao repositório, guie-me pelos passos do Dashboard ou proponha as mudanças de código. Nunca solicite chaves, senhas ou dados de cartão no chat. Ao terminar os testes, informe o que verificou e aguarde minha aprovação para ativar e divulgar o checkout em produção.`;

export const projectInstructions = `# Instruções do projeto

- Escopo: leia o PRD primeiro. Antes de editar, confirme a primeira jornada, o critério de aceite e as dúvidas.
- Projeto existente: confira o README, a estrutura do repositório e os testes. Preserve o que funciona e proponha a menor mudança possível.
- Dados: trabalhe com exemplos fictícios. Mantenha credenciais fora do chat e do Git.
- Revisão: apresente o plano e aguarde confirmação. Trabalhe em uma branch separada se o projeto usar Git.
- Entrega: diga o que mudou, o que conseguiu testar e como outra pessoa pode reproduzir o teste. Se não puder executar algo, indique como verificar.
- Publicação: solicite aprovação antes de mexer em infraestrutura de produção ou aplicar migrações no banco ativo.`;

export const prompts = [
  {
    id: "implementar", title: "Implementar a primeira versão",
    text: `Leia primeiro o PRD e depois as instruções do projeto enviados neste mesmo pedido, antes de propor código ou ferramentas.

1. Resuma em três linhas o objetivo e os critérios de aceite. Aponte as dúvidas que impedem o próximo passo.
2. Diga se vamos começar do zero ou adaptar uma base existente. Se já houver um projeto, explique o que pretende reaproveitar e como proteger o comportamento atual.
3. Mantenha a implementação dentro do escopo do PRD.

Aguarde minha confirmação antes de alterar o projeto. Se você não tiver acesso ao repositório ou não puder executar comandos, peça os trechos necessários e descreva como eu posso validar a mudança.`,
  },
  {
    id: "validar", title: "Validar a entrega",
    text: `Leia primeiro o PRD e depois as instruções do projeto enviadas neste mesmo pedido. Compare a aplicação com os critérios de aceite.

1. Use três cenários fictícios: um esperado, um com campos vazios e um com dados inválidos. Registre o resultado de cada teste.
2. Confira se credenciais ou outros segredos aparecem na interface, no código do navegador ou nos arquivos versionados.
3. Se houver URL pública, confira o endereço HTTPS e eventuais avisos no navegador.
4. Se o projeto guardar dados persistentes, confira as migrações e explique como testar backup e restauração em ambiente separado. Use valores fictícios nos exemplos.
5. Informe o que foi verificado de fato, o que ficou pendente e como voltar à versão anterior se a publicação falhar.`,
  },
] as const;

export const resources = [
  ["Hostinger VPS", "Consultar planos de VPS", HOSTINGER_VPS_URL],
  ["Registro de domínio", "Avaliar nomes e registro na Hostinger", "https://www.hostinger.com/br/registro-de-dominio"],
  ["hPanel", "Abrir o painel da Hostinger", "https://hpanel.hostinger.com/"],
  ["Ubuntu Server LTS", "Baixar o sistema do servidor", "https://ubuntu.com/download/server"],
  ["Git", "Baixar o Git", "https://git-scm.com/downloads/"],
  ["GitHub", "Criar um novo repositório", "https://docs.github.com/pt/repositories/creating-and-managing-repositories/creating-a-new-repository"],
  ["SSH", "Configurar o OpenSSH no Ubuntu", "https://ubuntu.com/server/docs/how-to/security/openssh-server/"],
  ["Docker Engine", "Instalar no Ubuntu", "https://docs.docker.com/engine/install/ubuntu/"],
  ["Docker Compose", "Instalar o plugin no Linux", "https://docs.docker.com/compose/install/linux/"],
  ["Caddy", "Instalar o servidor web", "https://caddyserver.com/docs/install"],
  ["HTTPS automático no Caddy", "Conferir os requisitos do certificado", "https://caddyserver.com/docs/automatic-https"],
  ["PostgreSQL", "Baixar o banco de dados", "https://www.postgresql.org/download/"],
  ["Drizzle ORM com PostgreSQL", "Configurar schema e consultas em JavaScript ou TypeScript", "https://orm.drizzle.team/docs/get-started/postgresql-new"],
  ["Migrações com Drizzle Kit", "Gerar, revisar e aplicar mudanças no esquema do banco", "https://orm.drizzle.team/docs/migrations"],
  ["Backup e restauração no PostgreSQL", "Conferir métodos de cópia e restauração", "https://www.postgresql.org/docs/current/backup.html"],
  ["Cloudflare DNS", "Criar registros DNS", "https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/"],
  ["Painel Cloudflare", "Abrir o painel de domínio e DNS", "https://dash.cloudflare.com/"],
  ["Stripe Sandbox", "Preparar um ambiente de teste sem cobranças reais", "https://docs.stripe.com/sandboxes"],
  ["Stripe Payment Links", "Cadastrar um preço e montar um checkout por link", "https://docs.stripe.com/payment-links/create"],
  ["Stripe Checkout", "Integrar a página de pagamento ao projeto", "https://docs.stripe.com/checkout/quickstart"],
  ["Stripe · confirmação e entrega", "Confirmar o pagamento com webhooks antes da entrega", "https://docs.stripe.com/checkout/fulfillment"],
  ["Stripe · testes de pagamento", "Usar os dados de teste oficiais", "https://docs.stripe.com/testing"],
] as const;

export const composeExample = `services:
  web:
    build: .
    restart: unless-stopped
    ports:
      - "127.0.0.1:3000:3000"
    env_file: .env
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16-alpine
    restart: unless-stopped
    env_file: .env
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  pgdata:`;

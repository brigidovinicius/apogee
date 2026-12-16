import "server-only";

export type Agent = { name: string; tools: string; trigger: string; assignment: string; sample: string };

function agent(name: string, tools: string, trigger: string, assignment: string, sample: string): Agent {
  return { name, tools, trigger, assignment, sample };
}

export const areas = [
  {
    name: "Infraestrutura Google",
    agents: [
      agent("Gmail", "Gmail", "Às 8h em dias úteis", "Separe mensagens urgentes, pendências e informes. Prepare uma resposta em rascunho para cada pendência, com o prazo ao lado.", "Um orçamento vence ao meio-dia, uma reunião mudou de sala e chegou uma newsletter."),
      agent("Google Agenda", "Google Agenda", "Toda segunda às 8h", "Organize a semana, sinalize choques de horário e sugira duas alternativas livres para cada conflito.", "Há entrevistas às 9h e às 9h30 de terça. Cada uma dura uma hora. A tarde está livre."),
      agent("Google Drive", "Google Drive", "Ao receber uma nova ata na pasta do projeto", "Leia os documentos da pasta permitida, identifique a versão mais recente e prepare o próximo rascunho com decisões e pendências.", "A ata de maio prevê entrega no dia 20. A de junho adia para o dia 25 e não indica responsável."),
      agent("Google Planilhas", "Google Planilhas", "Quando entrar uma nova linha", "Confira despesas, recibos ou leads. Mostre a atualização proposta em uma cópia da planilha e marque duplicatas antes de aplicar alterações.", "Duas linhas de R$ 40 têm o recibo 18. Uma terceira, de R$ 19, está sem comprovante."),
    ],
  },
  {
    name: "Dia a dia",
    agents: [
      agent("Treino", "Agenda e diário de treino", "Domingo à noite", "Distribua as sessões do meu plano já definido pelos horários livres e acompanhe o que fiz. Preserve as orientações do profissional.", "O plano prevê duas caminhadas. Há horários na terça e na quinta. Registrei apenas a de terça."),
      agent("Briefing da manhã", "Gmail, Agenda e conversas autorizadas", "Às 7h30", "Resuma mudanças desde ontem, compromissos, decisões que dependem de mim e a primeira tarefa do dia.", "O cliente antecipou a reunião das 10h para 9h e ainda espera o orçamento. A equipe entregou o relatório."),
      agent("Pipeline de vendas", "CRM e e-mail", "No fim do expediente", "Mostre quais contatos responderam, quais estão parados e o próximo passo por oportunidade, com uma data para revisão.", "A empresa A pediu demonstração ontem. A empresa B não responde há dez dias."),
      agent("Lembretes", "Agenda ou aplicativo de tarefas", "Quando eu ditar uma tarefa", "Extraia tarefa, data e hora. Pergunte por qualquer campo ambíguo e proponha o lembrete sem duplicar entradas.", "Tenho de buscar a encomenda amanhã e já há um lembrete para amanhã às 16h."),
      agent("WhatsApp", "Trechos autorizados do WhatsApp", "Quando eu fornecer as conversas do dia", "Separe decisões, pedidos e prazos por conversa ou grupo. Omita dados de terceiros que não sejam necessários.", "No grupo da feira pediram o cartaz até sexta. Na conversa de logística confirmaram o local."),
      agent("Contas e assinaturas", "Faturas e planilha", "Três dias antes do fechamento", "Liste vencimentos e cobranças recorrentes. Sinalize assinaturas possivelmente esquecidas para revisão, sem cancelar ou pagar.", "O extrato mostra duas mensalidades de armazenamento e a renovação de um serviço que saiu de uso."),
    ],
  },
  {
    name: "Empresarial",
    agents: [
      agent("Financeiro", "Planilha de contas e comprovantes", "Toda sexta às 15h", "Concilie faturas e pagamentos por número e valor. Separe quitadas, abertas e divergentes para conferência humana.", "A fatura 10 é de R$ 200 e tem comprovante de R$ 180. A 11 não tem comprovante."),
      agent("Marketing analytics", "Relatório de campanhas e planilha", "Toda segunda", "Compare investimento, leads e custo por lead entre campanhas. Mostre a conta, uma hipótese e um teste sem alterar orçamentos.", "A campanha A gastou R$ 120 por 12 leads. A B gastou R$ 100 por 5 leads."),
      agent("Vendas", "CRM e calendário", "Uma hora antes de cada reunião", "Resuma a etapa do funil, a última conversa, objeções e três perguntas para o cliente. Proponha o acompanhamento em rascunho.", "Um cliente testou o produto e quer discutir prazo de implantação antes de receber a proposta."),
      agent("Copywriter", "Manual de marca e editor de texto", "Ao receber uma pauta aprovada", "Escreva versões para post, anúncio e página. Respeite o tom da marca, identifique afirmações sem fonte e mantenha os textos em rascunho.", "A oficina de fotografia tem 12 vagas e é para iniciantes. O preço ainda não foi informado."),
      agent("Prospecção e qualificação de leads", "Sites institucionais e CRM", "Quando eu definir o perfil de cliente", "Compare empresas com os critérios informados, indique o cargo responsável e um canal institucional. Justifique a seleção e redija a abordagem sem enviar.", "O perfil pede varejistas com filiais. A rede A tem três lojas e a empresa B atua só no atacado."),
      agent("Despesas e recibos", "Drive e Planilhas", "Ao fechar uma viagem", "Agrupe recibos por data e categoria. Compare com as despesas declaradas e sinalize diferenças, documentos ausentes e possíveis duplicatas.", "Há R$ 60 de táxi e R$ 80 de refeição. Só encontrei um comprovante de R$ 65 do táxi."),
    ],
  },
  {
    name: "Viagens",
    agents: [
      agent("Roteiro de viagem", "Reservas, Drive e Agenda", "Ao receber uma confirmação", "Monte o itinerário diário em hora local, com intervalos para deslocamento. Marque o que está reservado e o que falta decidir.", "O voo chega às 10h, o hotel recebe a partir das 15h e há visita às 16h."),
      agent("Check-in", "Reserva, site da companhia e Drive", "Quando abrir o check-in", "Confira o trecho e as opções de assento. Solicite minha aprovação antes de confirmar, pagar adicionais ou guardar o cartão de embarque na pasta indicada.", "O assento 12A é pago e o 18C é gratuito. Não escolhi assento."),
      agent("Mudar a volta", "Reserva e site da companhia", "Quando eu pedir outra data", "Compare o custo total de antecipar ou remarcar a volta, incluindo taxas e diferença de tarifa. Preserve a reserva atual até minha confirmação.", "Antecipar custa R$ 60 de taxa e R$ 90 de diferença. Manter o voo não custa nada."),
      agent("Passagens baratas", "Buscador de voos e planilha", "Diariamente até a data limite", "Compare preços finais para as datas escolhidas com a mesma bagagem. Avise só quando o total ficar abaixo do teto. Não compre.", "O teto é R$ 500. Uma opção custa R$ 450 mais R$ 80 de bagagem e outra R$ 490 com bagagem."),
    ],
  },
  {
    name: "Pesquisa e notícia",
    agents: [
      agent("Pesquisa de um tema", "Web e editor de texto", "Ao receber a pergunta de pesquisa", "Resuma evidências por fonte, data e link. Separe o que está confirmado das hipóteses e explicite lacunas.", "Compare um anúncio de uma bolsa com um edital que não informa a data de inscrição."),
      agent("Notícias", "Fontes jornalísticas e institucionais", "Às 8h, três vezes por semana", "Selecione notícias de tecnologia, espaço e ciência. Agrupe duplicatas, diferencie a data do fato da publicação e explique a relevância.", "Dois jornais cobriram o mesmo lançamento de ontem. Uma terceira notícia é a correção de um estudo antigo."),
      agent("Acompanhamento", "Páginas públicas e histórico de consulta", "A cada manhã", "Compare a informação atual com o último registro de um tema, concorrente ou preço. Avise somente se houver mudança verificável, com fonte e data.", "O plano custava R$ 90. Hoje a página mostra R$ 80 apenas para novos clientes."),
      agent("Estudo", "Anotações e calendário", "Depois de cada sessão", "Monte um plano de revisão com perguntas e prática. Reserve mais tempo para tópicos em que errei e indique como medir a evolução.", "Acertei quatro de cinco questões sobre modelos e uma de cinco sobre gatilhos. Tenho 30 minutos."),
    ],
  },
  {
    name: "Criação de conteúdo",
    agents: [
      agent("Roteiros", "Notion e Google Drive", "Ao aprovar uma pauta", "Produza um roteiro curto para vídeo e uma versão para post. Separe abertura, demonstração, fontes e convite final. Deixe ambos em rascunho.", "A pauta é mostrar uma caixa de entrada antes e depois da triagem. O vídeo dura 45 segundos."),
      agent("Automações", "X, Notion, Canva e Google Drive", "Toda sexta de manhã", "Pesquise temas em alta, organize pautas e prepare os rascunhos e as peças da semana. Indique o responsável por revisar cada item e aguarde aprovação para publicar.", "Há uma notícia confirmada, uma dúvida recorrente de alunos e um evento na quinta. Prepare três pautas."),
      agent("Figma", "Conector do Figma e identidade da marca", "Depois que o texto for aprovado", "Planeje uma peça com dimensões, hierarquia e contraste. Após aprovação, trabalhe em uma cópia pelo conector e apresente o layout para revisão.", "Precisamos de um post quadrado com o título Oficina de IA, data dia 12 e logotipo no rodapé."),
    ],
  },
];

export function agentPrompt(item: Agent) {
  return [
    "Vamos testar o agente “" + item.name + "”. Limite-se a esta tarefa. " + item.assignment,
    "Na rotina real, use somente as fontes que eu autorizar (" + item.tools + "). Para a rotina, proponha este gatilho e aguarde meu aval — " + item.trigger + ".",
    "Agora faça apenas uma simulação com estes dados fictícios. " + item.sample,
    "Mostre a entrega, a evidência de cada decisão e o que falta confirmar. Se faltar informação, pergunte em vez de inventar.",
    "Não conecte contas, envie mensagens, publique, compre, agende ou altere dados sem minha aprovação específica para cada ação.",
  ].join("\n\n");
}

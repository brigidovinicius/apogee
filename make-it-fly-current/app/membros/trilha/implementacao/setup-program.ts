import "server-only";
import { boss } from "./program";

export type SetupStep = {
  title: string;
  instruction: string;
  check: string;
  prompt?: string;
  link?: { href: string; label: string };
};
export type Stage = { label: string; steps: SetupStep[] };

const openBoss = { href: boss, label: "Abrir Big Boss" };

export const setupProgram: Stage[] = [
  {
    label: "Instalação",
    steps: [
      {
        title: "Instale o Grok Bot",
        instruction: "Baixe o aplicativo no dispositivo que vai usar. Abra o Grok Bot e entre com a conta que vai administrar sua equipe.",
        link: { label: "Baixar Grok Bot", href: "https://grok.com/bot/download" },
        check: "O Grok Bot abre na conta certa.",
      },
      {
        title: "Confirme seu acesso",
        instruction: "Confira se a conta permite usar o Grok Bot. Se recebeu um cupom, resgate-o conforme as instruções do convite e confirme o acesso antes de contratar um plano.",
        check: "Minha conta permite usar o bot.",
      },
      {
        title: "Abra o Big Boss",
        instruction: "Abra o link do Método Apogee com a mesma conta. Se o Grok pedir confirmação para adicionar o Big Boss, confira o nome e confirme. Abra a conversa.",
        link: openBoss,
        check: "Consigo escrever na conversa do Big Boss.",
      },
    ],
  },
  {
    label: "Configuração",
    steps: [
      {
        title: "Defina a primeira tarefa",
        instruction: "Copie o texto, substitua os campos entre colchetes e envie ao Big Boss. Comece com uma tarefa que consiga conferir pessoalmente.",
        prompt: "Minha função é [função]. Quero delegar [uma tarefa]. Vou fornecer [entrada] e preciso receber [resultado] em [formato]. Repita o que entendeu e aguarde minha confirmação.",
        link: openBoss,
        check: "O Big Boss repetiu a tarefa e o resultado esperado.",
      },
      {
        title: "Configure um agente",
        instruction: "Confira o resumo e corrija o que faltar. Peça ao Big Boss a configuração de um único agente. Revise o nome e as instruções antes de confirmar a criação.",
        prompt: "Proponha um nome e instruções para um agente com essa função. Se faltar informação, pergunte. Peça minha aprovação antes de enviar, publicar, comprar ou alterar dados. Aguarde minha revisão.",
        link: openBoss,
        check: "O agente tem uma função e sabe quando pedir aprovação.",
      },
      {
        title: "Revise as permissões",
        instruction: "Confira de onde virão os dados. Se precisar de uma integração, conecte apenas a conta necessária e revise o acesso solicitado. Se puder fornecer a entrada na conversa, pule a conexão.",
        check: "Conferi a conta e deixei apenas os acessos necessários.",
      },
    ],
  },
  {
    label: "Validação",
    steps: [
      {
        title: "Teste sem executar ações",
        instruction: "Abra o agente que acabou de configurar. Substitua o campo por uma amostra fictícia e confira se a resposta tem o formato combinado.",
        prompt: "Use somente esta amostra fictícia [dados]. Mostre a entrega para revisão. Não acesse contas, envie mensagens nem altere arquivos. Aponte o que ficou pendente.",
        check: "Recebi o resultado esperado sem nenhuma ação externa.",
      },
      {
        title: "Confira quando o agente para",
        instruction: "Retire da amostra um dado obrigatório e envie o pedido de novo. O agente deve pedir o dado ausente. Se ele inventar uma resposta, ajuste a instrução e repita o teste.",
        check: "O agente pediu a informação que faltava.",
      },
      {
        title: "Salve e repita o teste",
        instruction: "Salve as instruções aprovadas no agente. Reabra a conversa, use uma nova amostra e confira a entrega e os limites de ação. Deixe agendamentos desligados até validar a repetição.",
        check: "Reabri o agente e confirmei que a configuração foi mantida.",
      },
    ],
  },
];

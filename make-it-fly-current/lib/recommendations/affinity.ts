import "server-only";
import type { BenefitAudience } from "@/lib/benefits/types";
import { areasForCourse, areasForWork } from "@/lib/opportunities/profile-match";
import { PROFILE_INTERESTS, RADAR_PROFILES, type RadarPreferences } from "@/lib/opportunities/radar-preferences";

type Interest = RadarPreferences["interests"][number];
type Profile = RadarPreferences["profiles"][number];
type Topic = { interests: Interest[]; profiles: Profile[] };
type Entry =
  | { source: "tool"; category: string; title: string }
  | { source: "benefit"; category: string | null; id: string; audience: BenefitAudience };

// Match stable category slugs and reviewed exceptions, never a word in free text.
const data: Topic = { interests: ["dados"], profiles: ["tech", "researcher"] };
const research: Topic = { interests: ["ciencia", "academia"], profiles: ["researcher", "student"] };
const design: Topic = { interests: ["artes"], profiles: ["builder"] };
const media: Topic = { interests: ["comunicacao", "artes"], profiles: [] };
const software: Topic = { interests: ["tecnologia"], profiles: ["tech", "builder"] };
const automation: Topic = { interests: ["tecnologia", "negocios"], profiles: ["builder", "entrepreneur"] };
const ai: Topic = { interests: ["ia"], profiles: ["ai"] };
const aiCode: Topic = { interests: ["ia", "tecnologia"], profiles: ["ai", "builder", "tech"] };
const robotics: Topic = { interests: ["robotica"], profiles: ["builder", "tech"] };

const benefitCategories = new Map<string, Topic>([
  ["dados", data], ["design", design], ["desenvolvimento", software], ["hospedagem", software],
  ["inteligencia-artificial", ai], ["automacao", automation], ["video", media],
  ["seguranca", { interests: ["tecnologia"], profiles: ["tech"] }],
  ["produtividade", { interests: ["negocios"], profiles: ["professional"] }],
  ["financeiro", { interests: ["negocios"], profiles: ["entrepreneur", "founder"] }],
  ["aprendizagem", { interests: ["educacao", "academia"], profiles: ["student"] }],
  ["marketing", { interests: ["comunicacao", "negocios"], profiles: ["entrepreneur"] }],
]);
const benefitOffers = new Map<string, Topic>([
  ["github-education-github-copilot", aiCode], ["github-education-datacamp", data],
  ["github-education-notion", research], ["github-education-microsoft-365", research],
  ["github-education-arduino", robotics], ["github-education-adafruit", robotics],
  ["autodesk-education", robotics], ["onshape-education", robotics],
  ["github-education-cartodb", { interests: ["dados", "geografia"], profiles: ["researcher"] }],
  ["github-education-poeditor", { interests: ["linguas", "tecnologia"], profiles: ["builder"] }],
  ["wolfram-mathematica-students", { interests: ["matematica", "ciencia", "dados"], profiles: ["researcher"] }],
  ["wolfram-alpha-pro-students", { interests: ["matematica", "ciencia"], profiles: ["researcher"] }],
  ["pluralsight-dev-essentials", software], ["n8n-startups", automation],
  ["elevenlabs-startups", { interests: ["ia", "comunicacao"], profiles: ["ai"] }],
]);

const toolCategories = new Map<string, Topic>([
  ["video", media], ["audio", media], ["imagem-e-design", design],
  ["dados", data], ["inteligencia-artificial", ai], ["automacao", automation],
  ["texto-e-pesquisa", research], ["produtividade-e-automacao", automation],
  ["programacao", software], ["sites-e-publicacao", software], ["infraestrutura", software],
  ["skills", ai], ["github-dados-e-apresentacoes", data], ["github-video", media],
  ["github-imagem-e-design", design], ["github-documentos-e-pesquisa", research],
  ["github-audio-e-transcricao", media], ["github-automacao", automation],
  ["github-ia-local", aiCode], ["github-programacao", software],
  ["github-aprendizado", { interests: ["ia", "educacao"], profiles: ["ai", "student"] }],
]);
// The toolbox uses generated UUIDs. Match its curated task labels and product names exactly.
const tools = new Map<string, Topic>([
  ["Claude", ai], ["ChatGPT", ai], ["Cursor", aiCode], ["Perplexity", research],
  ["Resuma planilhas e crie gráficos com IA", { interests: ["dados", "ia"], profiles: ["ai", "tech"] }],
  ["Monte painéis de vendas ligados ao banco de dados", { interests: ["dados", "negocios"], profiles: ["entrepreneur"] }],
  ["Crie apresentações com slides interativos", media],
  ["Crie slides a partir de uma ideia e exporte para PowerPoint", media],
  ["Desenhe protótipos e compartilhe componentes", design],
  ["Gere imagens e edite regiões específicas", design],
  ["Transcreva áudio em vários idiomas", { interests: ["comunicacao", "linguas"], profiles: [] }],
  ["Automatize tarefas entre serviços com etapas de IA", { interests: ["ia", "negocios"], profiles: ["ai", "builder"] }],
  ["Aprenda a construir seu primeiro agente de IA", aiCode],
  ["Rode modelos de IA no seu computador", aiCode],
  ["Aprenda RAG criando um assistente de pesquisa", { interests: ["ia", "ciencia"], profiles: ["researcher", "ai"] }],
]);

export function catalogueAffinity(settings: RadarPreferences) {
  const study = new Set<Interest>(areasForCourse(settings.course));
  const work = new Set<Interest>(areasForWork(settings));
  const studying = Boolean(settings.stage && settings.stage !== "graduate");

  return (entry: Entry) => {
    const audience = entry.source === "benefit" ? entry.audience : "geral";
    const student = audience === "estudantes";
    const startup = audience === "startups";
    // The questionnaire has no explicit nonprofit affiliation. Never infer it from an employer.
    if (student && (settings.stage === "graduate" || !studying && !settings.profiles.includes("student"))) return null;
    if (startup && !settings.profiles.some(profile => profile === "founder" || profile === "entrepreneur")) return null;
    if (!student && !startup && audience !== "geral") return null;

    const topic = entry.source === "tool"
      ? tools.get(entry.title) ?? toolCategories.get(entry.category)
      : benefitOffers.get(entry.id) ?? benefitCategories.get(entry.category ?? "");
    if (!topic) return null;
    const interest = settings.interests.find(value => topic.interests.includes(value));
    const profile = settings.profiles.find(value => topic.profiles.includes(value) ||
      (startup && (value === "founder" || value === "entrepreneur")) || (student && value === "student"));
    if (!interest && !profile) return null;
    const score = (interest ? 20 : 0) + (profile ? 10 : 0)
      + (topic.interests.some(value => study.has(value)) ? 3 : 0)
      + (topic.interests.some(value => work.has(value)) ? 2 : 0)
      + (student && studying ? 1 : 0);
    const reason = [
      interest && `Você acompanha ${PROFILE_INTERESTS[interest]}.`,
      profile && `Combina com o perfil ${RADAR_PROFILES[profile]} que você escolheu.`,
    ].filter(Boolean).join(" ");
    return { score, reason, checkRequirements: audience !== "geral", canNotify: Boolean(interest && profile && audience === "geral") };
  };
}

import "server-only";
import { matchLanguages } from "./language-requirements";
import { PROFILE_INTERESTS, RADAR_PROFILES, type RadarPreferences } from "./radar-preferences";
import { normalizeOpportunitySearch } from "./search";
import { dateInBrazil, isOpportunityOpen, type StudentOpportunity } from "./types";
import { AREAS, OPPORTUNITY_CATEGORIES } from "./vocabulary";

type Area = keyof typeof AREAS;
type Profile = RadarPreferences["profiles"][number];
type Interest = RadarPreferences["interests"][number];
type WorkArea = NonNullable<RadarPreferences["workArea"]>;

const courseAreas: readonly [RegExp, readonly Area[]][] = [
  [/\b(?:computacao|informatica|software|sistemas de informacao|programacao|cibernetica)\b/, ["tecnologia"]],
  [/\b(?:dados|estatistica)\b/, ["dados", "matematica"]],
  [/\b(?:inteligencia artificial|aprendizado de maquina)\b/, ["ia", "dados", "tecnologia"]],
  [/\b(?:robotica|mecatronica|engenharia eletrica|engenharia mecanica)\b/, ["robotica"]],
  [/\b(?:administracao|gestao|economia|contabilidade|empreendedorismo)\b/, ["negocios"]],
  [/\b(?:design|artes|arquitetura)\b/, ["artes"]],
  [/\b(?:jornalismo|publicidade|comunicacao)\b/, ["comunicacao"]],
  [/\b(?:medicina|enfermagem|psicologia|nutricao|odontologia|fisioterapia)\b/, ["saude"]],
  [/\b(?:direito|ciencias juridicas)\b/, ["direito"]],
  [/\b(?:pedagogia|educacao|licenciatura)\b/, ["educacao"]],
];

const academicAreas = ["matematica", "fisica", "quimica", "biologia", "astronomia", "geografia"] as const;
const scientificAreas: readonly Area[] = [...academicAreas, "clima", "ambiente", "neurociencia"];
const workAreas: Partial<Record<WorkArea, readonly Area[]>> = {
  technology: ["tecnologia", "dados", "ia"],
  product: ["artes"],
  business: ["negocios"],
  research: scientificAreas,
  education: ["educacao"],
  engineering: ["robotica", "tecnologia"],
  communication: ["comunicacao"],
  health: ["saude", "neurociencia"],
  services: ["negocios"],
  public: ["direito", "relacoes-internacionais"],
};
const academicStage = {
  "Ensino médio": "highSchool", "Graduação": "undergraduate", "Pós-graduação": "postgraduate",
} as const;
const degreeRequired = /\b(?:graduacao completa|graduacao concluida|diploma de graduacao|bachelor s degree required)\b/;
const studentRequired = /\b(?:estudantes|alunos|graduandos|universitarios|students)\b/;
const exclusivelyStudents = /\b(?:apenas|somente|exclusivamente) (?:para )?(?:estudantes|alunos|graduandos)\b/;
const publicAudience = /^(?:(?:abert[oa]|destinad[oa]) (?:ao publico geral|a todos(?: os interessados)?|a qualquer pessoa)|publico geral|qualquer pessoa|open to everyone|open to the public)$/;
const standaloneModality = /^(?:modalidade|formato|participacao|realizacao) (?:em )?(?:online|on line|a distancia|ead|presencial|hibrid[oa])$/;
const simpleStudentAudience = {
  highSchool: /^(?:apenas |exclusivamente |somente )?(?:para )?(?:estudantes|alunos) (?:do|de) ensino medio$/,
  undergraduate: /^(?:apenas |exclusivamente |somente )?(?:(?:para )?(?:estudantes|alunos) (?:universitarios|de graduacao)|graduandos|college students)$/,
  postgraduate: /^(?:apenas |exclusivamente |somente )?(?:para )?(?:estudantes|alunos) (?:de|da) pos graduacao$/,
} as const;

export function areasForCourse(course: string) {
  const value = normalizeOpportunitySearch(course);
  return new Set<Area>([
    ...courseAreas.flatMap(([pattern, areas]) => pattern.test(value) ? areas : []),
    ...academicAreas.filter(area => value.split(" ").includes(area)),
  ]);
}

export function areasForWork({ workArea, workAreaOther }: Pick<RadarPreferences, "workArea" | "workAreaOther">) {
  return workArea === "other"
    ? areasForCourse(workAreaOther ?? "")
    : new Set<Area>(workAreas[workArea ?? ""] ?? []);
}

function describeOpportunity(item: StudentOpportunity, title: string, requirements: string) {
  const areas = item.discovery?.areas ?? [];
  const interests = new Set<Interest>(areas);
  const categories = new Set([item.discovery?.primaryType, ...(item.categories ?? [])]);
  const subtype = item.discovery?.subtype;
  const hackathon = subtype === "hackathon" || /\bhackathons?\b/.test(title);
  const tech = areas.some(area => ["tecnologia", "ia", "dados", "robotica"].includes(area));
  const startupProgram = item.applicantType === "company" ||
    /\b(?:startups?|fundadores)\b/.test(title) &&
    (categories.has("competicoes") || item.kind === "Fomento" ||
      /\b(?:incubacao|aceleracao|para (?:startups?|fundadores))\b/.test(title));
  const venture = startupProgram || /\b(?:empreendedorismo|empreendedores|negocios)\b/.test(title);
  const prototype = /\b(?:prototipagem|prototipos?|maker|criacao de produtos)\b/.test(title);
  const research = item.applicantType === "researcher" || categories.has("pesquisa") ||
    /\b(?:para pesquisadores|iniciacao cientifica|projetos? de pesquisa|fomento a pesquisa)\b/.test(title);
  const academic = research || categories.has("intercambios") ||
    /\b(?:congresso|simposio|extensao universitaria|academicos?)\b/.test(title) ||
    categories.has("bolsas") && item.level !== "Público diverso";
  const eventOrLearning = hackathon || !research && (categories.has("eventos") || categories.has("formacao"));
  const career = item.employment || ["graduate_professional", "professor"].includes(item.applicantType ?? "") ||
    categories.has("carreira") && subtype !== "estagio" && item.kind !== "Estágio";
  const profiles = new Set<Profile>();

  if (research || areas.some(area => scientificAreas.includes(area))) interests.add("ciencia");
  if (academic) interests.add("academia");
  if (venture) interests.add("negocios");
  if (eventOrLearning && areas.includes("ia")) profiles.add("ai");
  if (eventOrLearning && tech) profiles.add("tech");
  if (item.applicantType !== "company" && (item.level !== "Público diverso" || subtype === "estagio" ||
    studentRequired.test(requirements))) profiles.add("student");
  if (venture || areas.includes("negocios") && categories.has("formacao")) profiles.add("entrepreneur");
  if (hackathon || prototype || tech && (item.editorialFocus === "extracurricular_project" || /\bbootcamp\b/.test(title))) profiles.add("builder");
  if (startupProgram) profiles.add("founder");
  if (career || /\b(?:para profissionais|publico profissional)\b/.test(requirements)) profiles.add("professional");
  if (research) profiles.add("researcher");
  return { areas, interests, profiles };
}

export type ProfileMatch = {
  opportunity: StudentOpportunity;
  reason: string;
  checkRequirements: boolean;
  canNotify: boolean;
  score: number;
  deadlineTime: number;
  publishedTime: number;
};

export function matchRadarProfile(
  items: readonly StudentOpportunity[],
  preferences: RadarPreferences,
  dismissed: ReadonlySet<string> = new Set(),
  now = new Date(),
): ProfileMatch[] {
  const nowMs = now.getTime();
  const today = dateInBrazil(now);
  const studyAreas = areasForCourse(preferences.course);
  const professionalAreas = areasForWork(preferences);
  const hasPersonalSignal = preferences.interests.length > 0 || studyAreas.size > 0 ||
    preferences.profiles.length > 0 || Boolean(preferences.stage);
  const matches: ProfileMatch[] = [];
  for (const item of items) {
    if (dismissed.has(item.id) || item.entranceExam || item.admissionProcess || item.applicantType === "institution" ||
      !isOpportunityOpen(item, today, nowMs)) continue;
    if (item.applicantType === "company" && !preferences.profiles.some(profile => profile === "founder" || profile === "entrepreneur")) continue;
    const title = normalizeOpportunitySearch(item.title);
    const requirements = normalizeOpportunitySearch(item.eligibility);
    const { areas, interests, profiles } = describeOpportunity(item, title, requirements);
    const category = OPPORTUNITY_CATEGORIES.find(({ id }) => preferences.categories.includes(id) &&
      (item.discovery?.primaryType === id || item.categories?.includes(id)));
    if (preferences.categories.length && !category) continue;

    const remote = item.employment?.workplace === "remote";
    const online = item.participationFormat === "online" || remote;
    const sameState = Boolean(preferences.stateCode && item.stateCode === preferences.stateCode);
    const local = sameState && (!preferences.cityName ||
      normalizeOpportunitySearch(item.cityName ?? "") === normalizeOpportunitySearch(preferences.cityName));
    if (preferences.format === "online" && !online || preferences.format === "local" && !online && !local) continue;

    const acceptedStage = item.level === "Público diverso" ? undefined : academicStage[item.level];
    const declaredStage = preferences.stage;
    if (declaredStage && acceptedStage && declaredStage !== acceptedStage) continue;
    if (degreeRequired.test(requirements) && (declaredStage === "highSchool" || declaredStage === "undergraduate")) continue;
    if (exclusivelyStudents.test(requirements) && preferences.stage === "graduate") continue;

    const matchingInterest = preferences.interests.find(interest => interests.has(interest));
    const matchingCourse = areas.some(area => studyAreas.has(area));
    const matchingWork = areas.some(area => professionalAreas.has(area));
    if (preferences.interests.length && !matchingInterest && !matchingCourse && !matchingWork) profiles.delete("professional");
    const profile = preferences.profiles.find(value => value !== "student" && profiles.has(value)) ??
      preferences.profiles.find(value => profiles.has(value));
    const matchingStage = Boolean(declaredStage && declaredStage === acceptedStage);
    if (!matchingInterest && !matchingCourse && !profile && !matchingStage && (hasPersonalSignal || !category)) continue;

    const language = matchLanguages(item.eligibility, preferences.languages);
    if (!language) continue;
    const topic = matchingInterest && `Você acompanha ${PROFILE_INTERESTS[matchingInterest]}.`;
    const role = profile && `Combina com o perfil ${RADAR_PROFILES[profile]} que você escolheu.`;
    const reason = [topic, role].filter(Boolean).join(" ") ||
      (matchingCourse ? "Tem relação com a área do seu curso."
        : matchingStage ? "A oportunidade é da sua etapa de formação."
          : category ? `Você busca ${category.label.toLocaleLowerCase("pt-BR")}.`
            : "");
    const audienceText = language.remaining.filter(statement => !standaloneModality.test(statement)).join(" ");
    const studentAudience = declaredStage && declaredStage !== "graduate" && preferences.profiles.includes("student") &&
      (acceptedStage === declaredStage || !item.applicantType || item.applicantType === "mixed") &&
      simpleStudentAudience[declaredStage].test(audienceText);
    const openToPublic = !acceptedStage && (!item.applicantType || item.applicantType === "mixed") &&
      publicAudience.test(audienceText);
    const audienceConfirmed = studentAudience || openToPublic;
    const formatConfirmed = online
      ? !item.stateCode || local || item.nationallyEligible === true
      : Boolean(item.participationFormat && local);
    const deadlineTime = item.deadlineAt ? Date.parse(item.deadlineAt)
      : item.deadline ? Date.parse(`${item.deadline}T23:59:59-03:00`) : Infinity;
    const primaryScore = matchingInterest && profile ? 30 : matchingInterest ? 20 : profile ? 10 : 0;
    matches.push({
      opportunity: item,
      reason: [reason, language.reason, remote ? "A vaga é remota." : online ? "A participação é online." : local ? "Fica na sua região." : ""]
        .filter(Boolean).join(" "),
      checkRequirements: !audienceConfirmed || !formatConfirmed,
      canNotify: Boolean(matchingInterest && profile &&
        audienceConfirmed && formatConfirmed && item.opportunityStatus === "open" && Number.isFinite(deadlineTime)),
      score: primaryScore + (matchingCourse ? 3 : 0) + (matchingWork ? 2 : 0) + (matchingStage ? 1 : 0),
      deadlineTime: Number.isFinite(deadlineTime) ? deadlineTime : Infinity,
      publishedTime: Date.parse(item.publishedAt ?? "") || 0,
    });
  }
  return matches.sort((a, b) => Number(a.checkRequirements) - Number(b.checkRequirements) ||
    b.score - a.score || a.deadlineTime - b.deadlineTime || b.publishedTime - a.publishedTime ||
    a.opportunity.id.localeCompare(b.opportunity.id));
}

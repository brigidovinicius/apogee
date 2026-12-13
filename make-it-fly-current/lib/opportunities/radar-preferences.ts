import { BRAZILIAN_STATE_CODES, normalizeBrazilianLocation, type BrazilianStateCode } from "./location";
import { AREAS, OPPORTUNITY_CATEGORIES } from "./vocabulary";

export const RADAR_FOR_YOU = "/membros/oportunidades/para-voce";
export const PROFILE_PREFERENCES = "/membros/perfil/radar";
export const RADAR_PREFERENCES = "/membros/oportunidades/preferencias";

export const RADAR_PROFILES = {
  ai: "Entusiasta de IA",
  tech: "Entusiasta de tecnologia",
  student: "Estudante",
  entrepreneur: "Empreendedor(a)",
  builder: "Builder",
  founder: "Founder",
  professional: "Profissional",
  researcher: "Pesquisador(a)",
  other: "Outro perfil",
} as const;

export const PROFILE_INTERESTS = {
  ...AREAS,
  negocios: "Empreendedorismo e negócios",
  ciencia: "Ciência e pesquisa",
  academia: "Mundo acadêmico",
} as const;

export const PRIMARY_PROFILE_INTERESTS = [
  "ia", "tecnologia", "negocios", "ciencia", "academia", "dados", "robotica", "artes",
] as const satisfies readonly (keyof typeof PROFILE_INTERESTS)[];

export const WORK_AREAS = {
  technology: "Tecnologia, dados e IA",
  product: "Produto e design",
  business: "Negócios, gestão e empreendedorismo",
  research: "Ciência e pesquisa",
  education: "Educação",
  engineering: "Engenharia e indústria",
  communication: "Comunicação e marketing",
  health: "Saúde",
  services: "Operações e serviços",
  public: "Setor público e impacto social",
  notWorking: "Não trabalho no momento",
  other: "Outra área",
} as const;

export const RADAR_STAGES = {
  highSchool: "Ensino médio",
  undergraduate: "Graduação",
  graduate: "Graduação concluída",
  postgraduate: "Pós-graduação",
} as const;

export const RADAR_FORMATS = {
  any: "Qualquer modalidade",
  online: "Somente online",
  local: "Online e presencial na minha região",
} as const;

export const RADAR_EMAIL_OPTIONS = {
  off: "Sem avisos por e-mail",
  weekly: "Resumo semanal",
  urgent: "Resumo semanal e prazos próximos",
} as const;

type Category = (typeof OPPORTUNITY_CATEGORIES)[number]["id"];
export type RadarEmail = keyof typeof RADAR_EMAIL_OPTIONS;
export type RadarPreferences = {
  profiles: (keyof typeof RADAR_PROFILES)[];
  course: string;
  stage: keyof typeof RADAR_STAGES | "";
  interests: (keyof typeof PROFILE_INTERESTS)[];
  workArea?: keyof typeof WORK_AREAS | "";
  workAreaOther?: string;
  employer?: string;
  jobTitle?: string;
  institution?: string;
  adminSharing?: Partial<Record<"profile" | "radar" | "attendance" | "album" | "image", boolean>>;
  categories: Category[];
  format: keyof typeof RADAR_FORMATS;
  stateCode: BrazilianStateCode | null;
  cityName: string | null;
};

export const EMPTY_RADAR_PREFERENCES: RadarPreferences = {
  profiles: [], course: "", stage: "", interests: [], workArea: "", workAreaOther: "", categories: [],
  format: "any", stateCode: null, cityName: null,
};

export function hasRadarPersonalization({ profiles, interests, categories, course, stage }: RadarPreferences) {
  return Boolean(profiles.length || interests.length || categories.length || course || stage);
}

export function missingRadarProfileFields(settings?: Pick<RadarPreferences, "profiles" | "interests">) {
  const profile = !settings?.profiles?.length;
  const interests = !settings?.interests?.length;
  return profile || interests ? { profile, interests } : null;
}

export const RADAR_PROFILE_REQUIRED_MESSAGE = "Escolha pelo menos um perfil e um interesse para continuar.";

function selectValues<T extends string>(values: readonly unknown[], allowed: readonly T[]): T[] {
  return allowed.filter(value => values.includes(value));
}

function textField(data: FormData, name: string) {
  const value = data.get(name);
  return typeof value === "string" ? value.trim() : "";
}

type ProfileAnswers = Pick<RadarPreferences, "profiles" | "interests" | "course" | "stage" | "workArea" | "workAreaOther" | "employer" | "jobTitle" | "institution" | "adminSharing">;
type RadarFilters = Pick<RadarPreferences, "categories" | "format" | "stateCode" | "cityName">;

export function parseMemberProfileAnswers(data: FormData): { settings: ProfileAnswers } | { error: string } {
  const profiles = selectValues(data.getAll("profiles"), Object.keys(RADAR_PROFILES) as RadarPreferences["profiles"]);
  const interests = selectValues(data.getAll("interests"), Object.keys(PROFILE_INTERESTS) as RadarPreferences["interests"]);
  const stage = selectValues([textField(data, "stage")], Object.keys(RADAR_STAGES) as RadarPreferences["stage"][])[0] ?? "";
  const course = textField(data, "course");
  const workArea = selectValues([textField(data, "workArea")], Object.keys(WORK_AREAS) as (keyof typeof WORK_AREAS)[])[0] ?? "";
  const workAreaOther = workArea === "other" ? textField(data, "workAreaOther") : "";
  if (course.length > 100 || workAreaOther.length > 80 || /[\p{Cc}]/u.test(course + workAreaOther)) {
    return { error: "Confira o curso e a área de trabalho e tente novamente." } as const;
  }
  const employer = workArea === "notWorking" ? "" : textField(data, "employer");
  const jobTitle = workArea === "notWorking" ? "" : textField(data, "jobTitle");
  const institution = textField(data, "institution");
  if ([employer, jobTitle, institution].some(value => value.length > 100 || /[\p{Cc}]/u.test(value))) {
    return { error: "Confira a empresa, o cargo e a instituição de ensino. Use até 100 caracteres por campo." };
  }
  const album = data.get("shareAlbum") === "yes";
  const adminSharing = {
    profile: data.get("shareProfile") === "yes", radar: data.get("shareRadar") === "yes",
    attendance: data.get("shareAttendance") === "yes", album,
    image: album && data.get("shareImages") === "yes",
  };
  return { settings: { profiles, interests, course, stage, workArea, workAreaOther, employer, jobTitle, institution, adminSharing } };
}

export function parseRadarPreferences(data: FormData): { settings: RadarFilters; email: RadarEmail } | { error: string } {
  const city = textField(data, "city");
  if (city.length > 80 || /[\p{Cc}]/u.test(city)) return { error: "Confira o nome da cidade." } as const;
  const state = selectValues([textField(data, "state")], BRAZILIAN_STATE_CODES)[0] ?? null;
  const format = selectValues([textField(data, "format")], Object.keys(RADAR_FORMATS) as RadarPreferences["format"][])[0] ?? "any";
  if (!state && (format === "local" || city)) return { error: "Selecione um estado para usar a localização." };
  const { location } = normalizeBrazilianLocation({ stateCode: state, cityName: city });
  if (city && !location.cityName) return { error: "Confira o nome da cidade." };
  const categories = selectValues(data.getAll("categories"), OPPORTUNITY_CATEGORIES.map(category => category.id));
  const email = selectValues([textField(data, "email")], Object.keys(RADAR_EMAIL_OPTIONS) as RadarEmail[])[0] ?? "off";
  return { settings: { categories, format, ...location }, email };
}

import "server-only";
import { RADAR_LANGUAGES, type LANGUAGE_LEVELS, type RadarPreferences } from "./radar-preferences";
import { normalizeOpportunitySearch } from "./search";

type Language = keyof typeof RADAR_LANGUAGES;
type Level = keyof typeof LANGUAGE_LEVELS;
const levels: Level[] = ["A1", "A2", "B1", "B2", "C1", "C2", "native"];
const aliases: Record<Language, string> = {
  pt: "portuguese", en: "english", es: "spanish", fr: "french", de: "german",
  it: "italian", ja: "japanese", zh: "chinese", ko: "korean", ru: "russian",
  ar: "arabic", nl: "dutch", libras: "brazilian sign language", hi: "hindi",
  sv: "swedish", pl: "polish", tr: "turkish",
};
const names = new Map<string, Language>([
  ["chines", "zh"], ["mandarim", "zh"], ["mandarin", "zh"], ["neerlandes", "nl"],
  ["holandes", "nl"], ["lingua brasileira de sinais", "libras"],
]);
for (const language of Object.keys(aliases) as Language[]) {
  names.set(aliases[language], language);
  names.set(normalizeOpportunitySearch(RADAR_LANGUAGES[language]), language);
}

const requiredPrefix = /^(?:exige(?: se)?|requer(?: se)?|(?:e )?(?:necessario|obrigatorio|exigido)(?: ter)?|requisitos?|idiomas? obrigatorios?|requires?|(?:applicants )?must (?:speak|have)|required languages?) /;
const requiredSuffix = / (?:(?:e|sao|is|are) )?(?:obrigatori[oa]s?|exigid[oa]s?|necessari[oa]s?|required|mandatory)$/;
const optional = /\b(?:nao|sem|dispensa|opcional|desejavel|preferencial|diferencial|recomendado|not|no|optional|preferred|desirable|recommended)\b/;
const certificate = /\b(?:toefl|ielts|toeic|delf|dalf|dele|jlpt|hsk)\b/;
const evidence = /\b(?:prova|comprovacao|comprovante|certificado|certificacao) de (?:proficiencia em )?(\w+)|\bproof of (\w+) proficiency\b/;
const levelPattern = /\b(?:[abc][12]|nativ[oa]|native)\b/;
// Editorial thresholds only. Descriptions never establish a formal CEFR
// equivalence and must be checked even when the declared level is high enough.
const descriptions: Record<string, [Level, string]> = {
  basico: ["A2", "básico"], basic: ["A2", "básico"],
  intermediario: ["B1", "intermediário"], intermediate: ["B1", "intermediário"],
  avancado: ["C1", "avançado"], advanced: ["C1", "avançado"],
  fluente: ["C1", "fluente"], fluencia: ["C1", "fluente"],
  fluent: ["C1", "fluente"], fluency: ["C1", "fluente"],
};
const descriptor = new RegExp(`\\b(?:${Object.keys(descriptions).join("|")})\\b`);

// Only accept a full, standalone language clause. Words left over after removing
// the level and its qualifiers may represent additional conditions or exceptions.
function parseTerm(part: string) {
  const level = part.match(levelPattern)?.[0];
  const word = part.match(descriptor)?.[0];
  const name = part.replace(level ? levelPattern : descriptor, " ")
    .replace(/\b(?:nivel|minimo|level|minimum|cefr|qecr|em|in|de|of|at least|pelo menos)\b/g, " ")
    .replace(/\s+/g, " ").trim();
  const language = names.get(name);
  if (!language) return null;
  const code = level?.startsWith("nativ") ? "native" : level?.toUpperCase();
  const [minimum, suffix] = word ? descriptions[word] : [code as Level | undefined, code === "native" ? "nativo" : code];
  const label = [RADAR_LANGUAGES[language].toLocaleLowerCase("pt-BR"), suffix].filter(Boolean).join(" ");
  return { language, minimum, label, exact: Boolean(level) };
}

function parseRequirement(statement: string) {
  const required = requiredPrefix.test(statement) || requiredSuffix.test(statement);
  const clause = statement.replace(requiredPrefix, "").replace(requiredSuffix, "")
    .replace(/ (?:ou (?:superior|equivalente)|or (?:higher|above|equivalent))$/, "");
  const either = /\b(?:ou|or)\b/.test(clause);
  const parts = clause.split(either ? / (?:ou|or) / : / (?:e|and) /);
  const terms = parts.map(parseTerm).filter(term => term !== null);
  if (parts.length !== terms.length) return null;
  // A single level shared across languages is ambiguous. Bare names only
  // count when the clause explicitly makes them mandatory.
  if (!terms.every(term => term.minimum) && (!required || terms.some(term => term.minimum))) return null;
  return { terms, either };
}

/** null means an explicit conflict. Keep unresolved statements in the audience
 * check, so neither an unknown level nor a certificate can authorize an alert. */
export function matchLanguages(eligibility: string, languages: RadarPreferences["languages"]) {
  const declared = languages && Object.entries(languages).some(([id, level]) =>
    Object.hasOwn(RADAR_LANGUAGES, id) && levels.includes(level));
  const remaining: string[] = [];
  const reasons = new Set<string>();
  // Keep a heading attached to its content and alternatives in one clause.
  const text = eligibility.replace(/:\s*\n/g, ": ").replace(/[.;\n]\s*(?=(?:ou|or)\b)/gi, " ");
  for (const raw of text.split(/[.;\n]+/u)) {
    const statement = normalizeOpportunitySearch(raw).replace(/\bno nivel\b/g, "nivel");
    if (!statement) continue;
    if (optional.test(statement) || /[<>≤≥]/u.test(raw)) {
      remaining.push(statement);
      continue;
    }
    const proof = statement.match(evidence);
    const language = proof && names.get(proof[1] ?? proof[2]);
    if (language || certificate.test(statement)) {
      reasons.add(language
        ? `Confira a exigência de comprovação de ${RADAR_LANGUAGES[language].toLocaleLowerCase("pt-BR")} na ficha.`
        : "Confira a certificação de idioma na ficha.");
      remaining.push(statement);
      continue;
    }
    const parsed = parseRequirement(statement);
    if (!parsed) {
      remaining.push(statement);
      continue;
    }
    const { terms, either } = parsed;
    const states = terms.map(({ language, minimum, exact }) => {
      const actual = languages?.[language];
      if (!declared) return "unknown";
      if (!actual) return "conflict";
      if (!minimum || !levels.includes(actual)) return "unknown";
      if (levels.indexOf(actual) < levels.indexOf(minimum)) return "conflict";
      return exact ? "match" : "unknown";
    });
    if (either ? states.every(state => state === "conflict") : states.includes("conflict")) return null;
    const met = either ? states.includes("match") : states.every(state => state === "match");
    const label = terms.map(term => term.label).join(either ? " ou " : " e ");
    reasons.add(met ? `Seu nível declarado é compatível com o requisito de ${label}.` : `Exige ${label}.`);
    if (!met) remaining.push(statement);
  }
  return { remaining, reason: [...reasons].join(" ") };
}

export const IA_BRASIL_FELLOWSHIP_SOURCE = "ia-brasil-fellowship-2027";

export function isIaBrasilFellowship2027(
  title: unknown,
  officialUrl: unknown,
  benefitType: unknown,
  categories: readonly string[] | undefined,
) {
  return title === "IA Brasil Fellowship 2027" &&
    officialUrl === "https://iabrasil.com/bolsa#inscricao" &&
    benefitType === "academic_scholarship" &&
    categories?.length === 1 && categories[0] === "bolsas";
}

import type { SurveyDefinition } from "./contract";

// Keep paired scores and comments together. If the editor changes the structure,
// fall back to the full form so that no new field or consent can be skipped.
export const officeSteps = [
  { title: "O encontro", start: 0, end: 3 },
  { title: "O espaço e as melhorias", start: 3, end: 6 },
  { title: "Grok Bot e próximos temas", start: 6, end: 8 },
  { title: "Divulgação e novidades", start: 8, end: 10 },
] as const;

export function hasOfficeSteps(survey: SurveyDefinition) {
  return survey.slug === "out-of-office" && !survey.radar && !survey.collaboration &&
    survey.questions.every(q => !q.skipIfNone && q.required === (q.kind === "score")) &&
    survey.questions.map(q => q.kind).join(",") === "score,text,score,score,text,text,choice,text,choice,choice";
}

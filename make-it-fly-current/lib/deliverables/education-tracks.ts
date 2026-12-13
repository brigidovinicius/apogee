export const educationTracks = {
  implementacao: {
    artwork: "implementacao",
    name: "Trilha de Implementação",
    text: "Planeje, teste e publique seu projeto com IA.",
    href: "/membros/trilha/implementacao",
    action: "Ver implementação",
  },
  aprendizagem: {
    artwork: "trilha",
    name: "Trilha de Aprendizagem",
    text: "Fundamentos de IA. Ainda não há aulas publicadas.",
    href: "/membros/trilha/aprendizagem",
    action: "Ver aprendizagem",
  },
} as const;

export type EducationTrack = keyof typeof educationTracks;

export function legacyTrackDestination(hash: string) {
  if (hash === "#aprendizagem") return educationTracks.aprendizagem.href;
  if (hash === "#implementacao") return educationTracks.implementacao.href;
  if (/^#atividade-[a-zA-Z0-9_-]{1,100}$/.test(hash)) return educationTracks.implementacao.href + hash;
  return null;
}

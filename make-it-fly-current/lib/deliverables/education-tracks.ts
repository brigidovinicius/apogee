export const educationTracks = {
  implementacao: {
    artwork: "implementacao",
    name: "Trilha de Implementação",
    text: "Aprenda a montar e coordenar sua equipe de agentes de IA.",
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

export const teamChapterTitle = "Crie sua equipe de funcionários IA";

export function implementationChapterHref(number: number) {
  return educationTracks.implementacao.href + "?capitulo=" + number;
}

export function legacyTrackDestination(hash: string, implementation = false) {
  if (/^#atividade-[a-zA-Z0-9_-]{1,100}$/.test(hash)) return implementationChapterHref(1) + hash;
  const chapter = hash.match(/^#capitulo-([1-3])$/);
  if (chapter) return implementationChapterHref(Number(chapter[1]));
  if (implementation) return null;
  if (hash === "#aprendizagem") return educationTracks.aprendizagem.href;
  if (hash === "#implementacao") return educationTracks.implementacao.href;
  return null;
}

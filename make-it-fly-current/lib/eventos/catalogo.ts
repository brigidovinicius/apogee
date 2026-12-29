import { PLACE, START } from "./out-of-office/event";

export const EVENTS_PATH = "/membros/eventos";
export const WORKSHOP = {
  slug: "workshop-codex-community-florianopolis",
  title: "Codex Community Workshop",
  location: "Florianópolis, SC",
  startsAt: "2026-11-21T18:00:00-03:00",
  dateLabel: "21 de novembro de 2026",
  recording: "/evento-openai/ao-vivo",
};
export const WORKSHOP_MEDIA_PATH = `${EVENTS_PATH}/${WORKSHOP.slug}`;
export const WORKSHOP_REFERENCES_PATH = "/admin/eventos/fotos";

export const upcomingEvents: readonly {
  slug: string;
  title: string;
  dateLabel: string;
  location: string;
  registration: string;
}[] = [];

export const OUT_OF_OFFICE = {
  slug: "out-of-office",
  title: "Out of Office",
  location: `${PLACE} · Florianópolis, SC`,
  startsAt: START,
  dateLabel: "18 de dezembro de 2026",
};
export const OUT_OF_OFFICE_PHOTOS = {
  href: EVENTS_PATH + "/" + OUT_OF_OFFICE.slug,
  label: "Ver fotos do evento",
};
export function isOfficeAlbum(next: string) {
  return next.split(/[?#]/, 1)[0].replace(/\/$/, "") === OUT_OF_OFFICE_PHOTOS.href;
}

export const mediaEvents = [OUT_OF_OFFICE, WORKSHOP];

export const PHOTO_API = "/api/eventos/fotos";
export function photoUrl(slug: string, path = "", mode?: "validar") {
  const params = new URLSearchParams();
  if (slug !== WORKSHOP.slug) params.set("evento", slug);
  if (mode) params.set("modo", mode);
  const query = params.toString();
  return PHOTO_API + path + (query ? `?${query}` : "");
}

export const VIDEO_API = "/api/eventos/video";
export const PHOTO_OPT_IN = "opt-in-v1";
export type PhotoOptIn = { granted: boolean; indexed: boolean };

export const SELFIE_CONSENT = "selfie-v1";
export const MAX_SELFIE_BYTES = 8 * 1024 * 1024;

export type AlbumPhoto = { id: string; thumbnail: string; download: string; match?: "latest" | "previous" };

export type PhotoSearch = { state: "idle" } | {
  state: "queued" | "processing" | "ready" | "failed";
  ticket: string;
  processed: number;
  total: number;
  found: number;
  added: number;
  unread: boolean;
  updated: number;
  issue?: "no_face" | "multiple_faces" | "invalid_image";
};

export function searchMessage(search: PhotoSearch) {
  switch (search.state) {
    case "idle": return "";
    case "queued": return "Recebemos sua selfie. A busca está na fila.";
    case "processing": return `Estamos buscando suas fotos. Já verificamos ${search.processed} de ${search.total}.`;
    case "failed": {
      if (search.issue === "no_face") return "Não encontramos um rosto. Tente uma selfie de frente, com boa iluminação.";
      if (search.issue === "multiple_faces") return "Encontramos mais de um rosto. Tire uma selfie em que apareça só você.";
      if (search.issue === "invalid_image") return "Não foi possível ler a imagem. Tire outra selfie.";
      return "A busca foi interrompida. Tire outra selfie para tentar de novo.";
    }
    case "ready": {
      if (!search.found) return "Busca concluída. Não encontramos fotos com essa selfie. Tente de frente e com boa iluminação.";
      const matches = search.found === 1 ? "1 foto" : `${search.found} fotos`;
      if (!search.added) return `Busca concluída. Encontramos ${matches}. ${search.found === 1 ? "Ela já estava salva" : "Todas já estavam salvas"} na sua conta.`;
      if (search.found === search.added) return `Busca concluída. Salvamos ${matches} em Minhas fotos.`;
      return `Busca concluída. Encontramos ${matches} e salvamos ${search.added === 1 ? "1 foto nova" : `${search.added} fotos novas`} em Minhas fotos.`;
    }
  }
}

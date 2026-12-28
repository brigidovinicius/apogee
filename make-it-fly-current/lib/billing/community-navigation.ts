import { batchNumber } from "@/lib/navigation/result-window";
import { educationTracks } from "@/lib/deliverables/education-tracks";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { radarDetailReturnPath } from "@/lib/opportunities/detail-path";

export type ToolboxSection = "github" | "aplicativos";

/** Only product destinations; never forward personal data, arbitrary queries or external URLs. */
export function communityReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.length > 4096 || /[\\\u0000-\u001f]/.test(value)) return "/membros/oportunidades";
  if (Object.values(educationTracks).some(track => track.href === value)) return value;
  if (value === FIRST_DEPLOY_GUIDE.memberHref) return educationTracks.implementacao.href;
  if (value === "/membros/trilha") return value;
  if (value === "/membros" || value === "/membros/beneficios") return value;
  try {
    const u = new URL(value, "https://apogee.invalid");
    if (u.origin !== "https://apogee.invalid") return "/membros/oportunidades";
    if (/^\/membros\/beneficios(?:\/[A-Za-z0-9_-]{1,200})?$/.test(u.pathname)) {
      const filters = new URLSearchParams();
      for (const name of ["q", "categoria", "publico"]) {
        const value = u.searchParams.get(name);
        if (value && value.length <= 100 && !/[\\\u0000-\u001f]/.test(value)) filters.set(name, value);
      }
      const batch = batchNumber(u.searchParams.get("lote"));
      if (batch > 1) filters.set("lote", String(batch));
      return u.pathname + (filters.size ? `?${filters}` : "");
    }
    if (u.pathname === "/membros/ferramentas") {
      const category = u.searchParams.get("categoria");
      const filters = new URLSearchParams();
      const section = u.searchParams.get("secao");
      if (section === "github" || section === "aplicativos") filters.set("secao", section);
      if (category && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category) && category.length <= 80) filters.set("categoria", category);
      return u.pathname + (filters.size ? `?${filters}` : "");
    }
  } catch { return "/membros/oportunidades"; }
  return radarDetailReturnPath(value);
}

export function toolboxReturnPath(category: string | null, section?: ToolboxSection) {
  const filters = new URLSearchParams();
  if (section) filters.set("secao", section);
  if (category) filters.set("categoria", category);
  return communityReturnPath("/membros/ferramentas" + (filters.size ? `?${filters}` : ""));
}

export function isAnnualPurchasePath(path: string) {
  return ["/membros/assinatura", "/membros/ativar-assinatura"].includes(path.split(/[?#]/, 1)[0]);
}

export function annualSummaryPath(resource: string) {
  return `/membros/assinatura?next=${encodeURIComponent(communityReturnPath(resource))}`;
}

export function annualResourceLabel(path: string) {
  const track = Object.values(educationTracks).find(track => track.href === path);
  if (track) return `Abrir a ${track.name}`;
  if (path === "/membros/trilha") return "Abrir trilhas";
  if (path === FIRST_DEPLOY_GUIDE.memberHref) return "Abrir a Trilha de Implementação";
  if (path.startsWith("/membros/meu-calendario/salvar/")) return "Salvar a oportunidade na agenda";
  if (path.startsWith("/membros/oportunidades/")) return "Abrir a oportunidade";
  if (path.startsWith("/membros/oportunidades")) return "Continuar no Radar";
  if (path.startsWith("/membros/ferramentas")) return "Abrir Caixa de Ferramentas";
  if (path === "/membros/beneficios") return "Ver benefícios";
  if (path.startsWith("/membros/meu-calendario")) return "Abrir minha agenda";
  if (path.startsWith("/membros/colecoes")) return "Abrir minhas coleções";
  return "Abrir meus recursos";
}

export function communityPlansPath(resource: string) {
  if (resource === "/membros") return "/comunidade#planos";
  return `/comunidade?next=${encodeURIComponent(communityReturnPath(resource))}#planos`;
}

export function registrationEntryPath(next: string) {
  return `/membros/cadastro?next=${encodeURIComponent(next)}`;
}

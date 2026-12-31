import Link from "next/link";
import { MemberPageHero } from "./member-page-hero";

const resources = {
  beneficios: { title: "Benefícios", href: "/membros/beneficios", summary: "Encontre descontos e créditos de parceiros e confira as condições de cada oferta." },
  ferramentas: { title: "Caixa de Ferramentas", href: "/membros/ferramentas", summary: "Uma curadoria de conteúdo para dar superpoderes à sua IA." },
};

export function ResourceHeader({ area, showRelated = true }: { area: keyof typeof resources; showRelated?: boolean }) {
  const current = resources[area];
  const other = resources[area === "beneficios" ? "ferramentas" : "beneficios"];
  return <MemberPageHero area={area} title={current.title} summary={current.summary}>
    {showRelated && <Link href={other.href} data-ap-button="secondary">{area === "ferramentas" ? "Ver benefícios" : "Abrir Caixa de Ferramentas"}</Link>}
  </MemberPageHero>;
}

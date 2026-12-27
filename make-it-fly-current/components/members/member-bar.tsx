import Link from "next/link";
import { MenuSearch } from "@/components/site/menu-search";
import { Bell } from "lucide-react";
import { AreaIcon } from "@/components/site/area-icon";
import { AdminModeSwitcher } from "@/components/admin/admin-mode-switcher";
import type { CurrentMember } from "@/lib/members/dal";
import { personalCalendarEnabled } from "@/lib/opportunities/personal-calendar";
import { collectionsEnabled } from "@/lib/opportunities/collections";
import { MemberNavigation } from "./member-navigation";
import { memberResourceAvailability } from "@/lib/members/resource-availability";
import { radarAccess } from "@/lib/billing/store";
import { mcpEnabled } from "@/lib/mcp/config";
import { educationTracks, type EducationTrack } from "@/lib/deliverables/education-tracks";
import { EVENTS_PATH } from "@/lib/eventos/catalogo";
import styles from "./member-navigation.module.css";

export type MemberSection = "home" | "forum" | "perfil" | "radar" | "calendario" | "colecoes" | "protecao" | "ferramentas" | "beneficios" | "trilha" | EducationTrack | "assinatura" | "suporte" | "blog" | "integracoes" | "eventos" | "notificacoes";
export type MemberBarProps = {
  member: CurrentMember;
  current?: MemberSection;
  accountPage?: "cadastro" | "interesses" | "preferencias" | "avisos" | "atividade";
};

export async function MemberBar({ member, current, accountPage }: MemberBarProps) {
  const selected = accountPage ?? current;
  const calendar = personalCalendarEnabled(), collections = collectionsEnabled();
  const [resources, radar] = await Promise.all([
    memberResourceAvailability(member.id, member.role),
    (calendar || collections) ? radarAccess(member.id, process.env.STRIPE_MODE !== "test", { claimPurchases: false }).catch(() => null) : null,
  ]);
  const links = [
    { key: "home", href: "/membros", label: "Minha comunidade" },
    { key: "notificacoes", href: "/membros/notificacoes", label: "Notificações" },
    { key: "radar", href: "/membros/oportunidades", label: "Radar" },
    { key: "beneficios", href: "/membros/beneficios", label: "Benefícios" },
    { key: "eventos", href: EVENTS_PATH, label: "Eventos" },
    ...(radar?.active && calendar ? [{ key: "calendario", href: "/membros/meu-calendario", label: "Meu calendário" }] : []),
    ...(radar?.active && collections ? [{ key: "colecoes", href: "/membros/colecoes", label: "Minhas coleções" }] : []),
  ];
  const more = [
    ...(resources.ferramentas ? [{ key: "ferramentas", href: "/membros/ferramentas", label: "Caixa de Ferramentas" }] : []),
    { key: "aprendizagem", href: educationTracks.aprendizagem.href, label: educationTracks.aprendizagem.name },
    { key: "implementacao", href: educationTracks.implementacao.href, label: educationTracks.implementacao.name },
    { key: "blog", href: "/membros/blog", label: "Blog" },
    { key: "forum", href: "/membros/forum", label: "Fórum" },
    ...(mcpEnabled() ? [{ key: "integracoes", href: "/membros/integracoes/mcp", label: "Integrações de IA" }] : []),
  ];
  const account = [
    { key: "cadastro", href: "/membros/perfil/editar", label: "Editar cadastro" },
    { key: "interesses", href: "/membros/perfil/radar", label: "Perfil e interesses" },
    { key: "preferencias", href: "/membros/oportunidades/preferencias", label: "Preferências do Radar" },
    { key: "avisos", href: "/membros/notificacoes/preferencias", label: "Preferências de notificações" },
    { key: "atividade", href: "/membros/minha-atividade", label: "Minha atividade" },
    { key: "assinatura", href: "/membros/assinatura", label: "Minha assinatura" },
    { key: "suporte", href: "/membros/suporte", label: "Ajuda e suporte" },
  ];
  return <MemberNavigation>
    {member.role === "admin" ? <AdminModeSwitcher mode="user" compact /> : null}
    <MenuSearch items={[...links, ...more, ...account].map(({ key, href, label }) => ({ href, label, current: key === selected }))}>
      <nav aria-label="Navegação da área de membros" className={styles.links}>
        <p className={styles.resourceLabel}>Início e descoberta</p>
        {links.map(({ key, href, label }) => <Link key={key} href={href} prefetch={false} aria-current={selected === key ? "page" : undefined}>
          {key === "notificacoes" ? <Bell size={20} className={styles.bell} aria-hidden="true" /> : <AreaIcon area={key} />}
          <span>{label}</span>
        </Link>)}
      </nav>
      <nav aria-labelledby="member-resource-nav" className={styles.resources}>
        <p className={styles.resourceLabel} id="member-resource-nav">Aprender e participar</p>
        <div className={styles.links}>
          {more.map(({ key, href, label }) => <Link key={key} href={href} prefetch={false} aria-current={selected === key ? "page" : undefined}><AreaIcon area={key} />{label}</Link>)}
        </div>
      </nav>
      <nav aria-labelledby="member-account-nav" className={styles.resources}>
        <p className={styles.resourceLabel} id="member-account-nav">Minha conta</p>
        <div className={styles.links}>
          {account.map(({ key, href, label }) => <Link key={key} href={href} prefetch={false}
            aria-current={selected === key ? "page" : undefined}>{label}</Link>)}
        </div>
      </nav>
    </MenuSearch>
  </MemberNavigation>;
}

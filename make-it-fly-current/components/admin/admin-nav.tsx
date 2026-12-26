"use client";

import { MenuSearch } from "@/components/site/menu-search";
import { LayoutDashboard, Radar, Wrench, Gift, GraduationCap, Route, CreditCard, Newspaper, PenLine, MailPlus, ContactRound, ClipboardList, ChartNoAxesCombined, Users, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import styles from "./admin.module.css";

const liveItems = [
  { icon: LayoutDashboard, href: "/admin", label: "Painel", exact: true },
  { icon: Radar, href: "/admin/radar", label: "Radar", exact: false },
  { icon: Wrench, href: "/admin/ferramentas", label: "Caixa de ferramentas", exact: false },
  { icon: Gift, href: "/admin/beneficios", label: "Benefícios", exact: false },
  { icon: GraduationCap, href: "/admin/cursos", label: "Cursos avulsos", exact: false },
  { icon: Route, href: "/admin/trilha", label: "Trilha", exact: false },
  { icon: CreditCard, href: "/admin/assinaturas", label: "Assinaturas", exact: false },
  { icon: Newspaper, href: "/admin/posts", label: "Blog", exact: false },
  { icon: PenLine, href: "/membros/editorial", label: "Área editorial", exact: false },
  { icon: MailPlus, href: "/admin/convites", label: "Convites", exact: false },
  { icon: ContactRound, href: "/admin/comunidade", label: "Contatos do evento", exact: false },
  { icon: ClipboardList, href: "/admin/pesquisas", label: "Pesquisas", exact: false },
  { icon: ChartNoAxesCombined, href: "/admin/comportamento", label: "Comportamento", exact: false },
  { icon: Users, href: "/admin/usuarios", label: "Usuários", exact: false },
  { icon: ShoppingBag, href: "/admin/loja/drops", label: "Cadastros dos drops", exact: false },
] as const;

const plannedItems = ["Moderação", "Fila e jobs", "Auditoria"];

function closeMobileMenu(menu: HTMLDetailsElement | null | undefined) {
  if (!menu?.open) return;
  menu.open = false;
  menu.querySelector("summary")?.focus();
}

export function AdminMobileMenu() {
  return (
    <details className={styles.mobileMenu} onKeyDown={(event) => {
      if (event.key !== "Escape" || !event.currentTarget.open) return;
      event.preventDefault();
      closeMobileMenu(event.currentTarget);
    }}>
      <summary data-ap-disclosure="">Menu</summary>
      <AdminNav compact />
    </details>
  );
}

export function AdminNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const navigationRef = useRef<HTMLElement>(null);

  return (
    <nav ref={navigationRef} className={compact ? styles.compactNav : styles.navigation} aria-label="Administração">
      <MenuSearch key={pathname} items={liveItems.map(({ label, href, exact }) => ({
        label, href, current: exact ? pathname === href : pathname.startsWith(href),
      }))} onSelect={compact ? () => closeMobileMenu(navigationRef.current?.closest("details")) : undefined}>
        <p className={styles.navLabel}>Operação</p>
        {liveItems.map((item) => {
          const current = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link href={item.href} key={item.href} aria-current={current ? "page" : undefined}
              onNavigate={compact ? () => closeMobileMenu(navigationRef.current?.closest("details")) : undefined}>
              <item.icon size={18} aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
        <p className={styles.navLabel}>Dependem de contrato</p>
        {plannedItems.map((label) => (
          <span className={styles.disabledNavItem} aria-disabled="true" key={label}>
            <span aria-hidden> - </span>
            {label}
            <small>Indisponível</small>
          </span>
        ))}
      </MenuSearch>
    </nav>
  );
}

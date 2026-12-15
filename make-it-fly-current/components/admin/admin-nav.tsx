"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import styles from "./admin.module.css";

const liveItems = [
  { href: "/admin", label: "Painel", exact: true },
  { href: "/admin/radar", label: "Radar", exact: false },
  { href: "/admin/ferramentas", label: "Caixa de ferramentas", exact: false },
  { href: "/admin/beneficios", label: "Benefícios", exact: false },
  { href: "/admin/cursos", label: "Cursos avulsos", exact: false },
  { href: "/admin/trilha", label: "Trilha", exact: false },
  { href: "/admin/assinaturas", label: "Assinaturas", exact: false },
  { href: "/admin/posts", label: "Blog", exact: false },
  { href: "/membros/editorial", label: "Área editorial", exact: false },
  { href: "/admin/convites", label: "Convites", exact: false },
  { href: "/admin/comunidade", label: "Contatos do evento", exact: false },
  { href: "/admin/pesquisas", label: "Pesquisas", exact: false },
  { href: "/admin/comportamento", label: "Comportamento", exact: false },
  { href: "/admin/usuarios", label: "Usuários", exact: false },
  { href: "/admin/loja/drops", label: "Cadastros dos drops", exact: false },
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
      <summary>Menu</summary>
      <AdminNav compact />
    </details>
  );
}

export function AdminNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const navigationRef = useRef<HTMLElement>(null);

  return (
    <nav ref={navigationRef} className={compact ? styles.compactNav : styles.navigation} aria-label="Administração">
      <p className={styles.navLabel}>Operação</p>
      {liveItems.map((item) => {
        const current = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link href={item.href} key={item.href} aria-current={current ? "page" : undefined}
            onNavigate={compact ? () => closeMobileMenu(navigationRef.current?.closest("details")) : undefined}>
            <span aria-hidden>{item.label.slice(0, 2).toUpperCase()}</span>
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
    </nav>
  );
}

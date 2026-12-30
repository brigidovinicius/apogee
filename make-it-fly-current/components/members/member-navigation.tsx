"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import styles from "./member-navigation.module.css";

export function MemberNavigation({ children }: { children: ReactNode }) {
  const sidebar = useRef<HTMLElement>(null);
  const disclosure = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLElement>(null);

  useEffect(() => {
    const dismiss = (event: Event) => {
      // The clear button can unmount before the document receives its click.
      if (disclosure.current?.open && sidebar.current && !event.composedPath().includes(sidebar.current)) {
        disclosure.current.open = false;
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("click", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("click", dismiss);
    };
  }, []);

  return <aside ref={sidebar} className={styles.sidebar} aria-label="Menu de membros" onKeyDown={event => {
    if (event.key === "Escape" && disclosure.current?.open) {
      event.preventDefault();
      disclosure.current.open = false;
      toggle.current?.focus();
    }
  }}>
    <a href="#conteudo-membro" className={styles.skip}>Pular navegação de membros</a>
    {/* Native open can change before hydration. Keep the shared links outside
        details so the desktop sidebar is accessible even when it is closed. */}
    <details ref={disclosure} className={styles.disclosure} suppressHydrationWarning>
      <summary ref={toggle} className={styles.toggle} data-ap-disclosure="" aria-controls="navegacao-membro">
        <Menu className={styles.menuIcon} size={20} aria-hidden="true" />
        <X className={styles.closeIcon} size={20} aria-hidden="true" />
        Menu de membros
      </summary>
    </details>
    <div id="navegacao-membro" className={styles.navigation} onClick={event => {
      if (disclosure.current?.open && (event.target as Element).closest("a")) disclosure.current.open = false;
    }}>{children}</div>
  </aside>;
}

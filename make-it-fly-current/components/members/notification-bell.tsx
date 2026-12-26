"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./account-menu.module.css";

export function NotificationBell({ pathname }: { pathname: string }) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let request: AbortController | undefined;
    async function refresh() {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      try {
        const response = await fetch("/api/membros/notificacoes", {
          method: "POST", headers: { "X-Apogee-Notifications": "1" },
          cache: "no-store", signal,
        });
        const count = response.ok ? (await response.json()).unread : null;
        if (!signal.aborted) setUnread(Number.isSafeInteger(count) && count > 0 ? count : 0);
      } catch {
        // The inbox remains reachable even if its counter is unavailable.
        if (!signal.aborted) setUnread(0);
      }
    }
    void refresh();
    window.addEventListener("apogee:notifications", refresh);
    return () => {
      request?.abort();
      window.removeEventListener("apogee:notifications", refresh);
    };
  }, [pathname]);

  const label = unread ? `Notificações, ${unread} ${unread === 1 ? "não lida" : "não lidas"}` : "Notificações";
  return <Link href="/membros/notificacoes" prefetch={false} className={styles.bell}
    aria-current={pathname === "/membros/notificacoes" ? "page" : undefined}
    aria-label={label} title={label} data-ap-icon-only="" data-ap-button="secondary">
    <Bell size={20} aria-hidden="true" />
    {unread > 0 && <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
  </Link>;
}

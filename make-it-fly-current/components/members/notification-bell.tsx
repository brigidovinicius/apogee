"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./account-menu.module.css";

export function NotificationBell({ pathname }: { pathname: string }) {
  const [unread, setUnread] = useState(0);
  const router = useRouter();
  useEffect(() => {
    let request: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tracking = false;
    async function refresh() {
      clearTimeout(timer);
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      try {
        const response = await fetch("/api/membros/notificacoes", {
          method: "POST", headers: { "X-Apogee-Notifications": "1" },
          cache: "no-store", signal,
        });
        if (!response.ok) throw new Error();
        const { unread: count, photoPending } = await response.json();
        if (signal.aborted) return;
        setUnread(Number.isSafeInteger(count) && count > 0 ? count : 0);
        if (tracking && !photoPending && pathname === "/membros/notificacoes") router.refresh();
        tracking = photoPending === true;
      } catch {
        // The inbox remains reachable even if its counter is unavailable.
        if (!signal.aborted && !tracking) setUnread(0);
      } finally {
        if (!signal.aborted && tracking && !document.hidden) timer = setTimeout(refresh, 10000);
      }
    }
    const resume = () => { if (!document.hidden) void refresh(); };
    void refresh();
    window.addEventListener("apogee:notifications", refresh);
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      request?.abort();
      window.removeEventListener("apogee:notifications", refresh);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [pathname, router]);

  const label = unread ? `Notificações, ${unread} ${unread === 1 ? "não lida" : "não lidas"}` : "Notificações";
  return <Link href="/membros/notificacoes" prefetch={false} className={styles.bell}
    aria-current={pathname === "/membros/notificacoes" ? "page" : undefined}
    aria-label={label} title={label} data-ap-icon-only="" data-ap-button="secondary">
    <Bell size={20} aria-hidden="true" />
    {unread > 0 && <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
  </Link>;
}

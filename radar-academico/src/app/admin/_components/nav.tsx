"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Administração do Radar" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-4 text-sm font-semibold">
        <Link data-ap-button="secondary" href="/" className="mr-auto">Radar público</Link>
        <Link data-ap-button="secondary" href="/admin/fontes" aria-current={path === "/admin/fontes" ? "page" : path.startsWith("/admin/fontes/") ? "location" : undefined}>Fontes</Link>
        <Link data-ap-button="secondary" href="/admin/descoberta" aria-current={path === "/admin/descoberta" ? "page" : undefined}>Descoberta e agenda</Link>
        <Link data-ap-button="secondary" href="/admin/ingestoes" aria-current={path === "/admin/ingestoes" ? "page" : undefined}>Ingestões</Link>
        <Link data-ap-button="secondary" href="/admin/revisao" aria-current={path === "/admin/revisao" ? "page" : undefined}>Catálogo</Link>
      </div>
    </nav>
  );
}

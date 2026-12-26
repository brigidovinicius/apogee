import Link from "next/link";

export function AdminNav() {
  return (
    <nav className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-6 px-6 py-4 text-sm font-semibold">
        <Link data-ap-button="secondary" href="/" className="mr-auto">Radar Acadêmico</Link>
        <Link data-ap-button="secondary" href="/admin/fontes">Fontes</Link>
        <Link data-ap-button="secondary" href="/admin/descoberta">Descoberta e agenda</Link>
        <Link data-ap-button="secondary" href="/admin/ingestoes">Ingestões</Link>
        <Link data-ap-button="secondary" href="/admin/revisao">Catálogo</Link>
      </div>
    </nav>
  );
}

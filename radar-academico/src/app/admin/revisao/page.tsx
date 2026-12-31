import { ActionArrow } from "../_components/action-arrow";
import { AdminNav } from "../_components/nav";
import { requireAdmin } from "@/lib/auth/admin";
import { listLiveCatalogue } from "@/lib/db/live-catalogue";
export const dynamic = "force-dynamic";
export default async function CataloguePage() {
  await requireAdmin();
  const items = await listLiveCatalogue();
  return <><AdminNav /><main className="radar-rail radar-record py-8"><h1 id="experiencia" tabIndex={-1} className="text-3xl font-bold">Catálogo ao vivo</h1>
    <p>Crie, edite e exclua oportunidades no painel da Apogee. As fichas válidas coletadas entram automaticamente.</p>
    <a className="mt-4" data-ap-button="primary" href="https://apogee.community/oportunidades">Consultar catálogo público <ActionArrow /></a>
    <ul>{items.map((item) => <li key={String(item.id)} className="my-4"><a data-ap-button="secondary" href={String(item.officialUrl)}>{String(item.title)}</a></li>)}</ul>
  </main></>;
}

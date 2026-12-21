import Link from "next/link";
import { notFound } from "next/navigation";
import editorStyles from "@/app/admin/posts/posts.module.css";
import { AdminNotice, AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { listAdminPosts } from "@/lib/blog/data";
import { statusLabel } from "@/lib/blog/shared";
import { editorialAccess, editorialPath, requireEditorialCapability } from "@/lib/editorial/access";
import { listEditorialDrafts } from "@/lib/editorial/drafts";
import { editorialArea, editorialLabels, hasEditorialCapability, type EditorialArea } from "@/lib/editorial/permissions";
import { suggestionStorageReady } from "@/lib/editorial/suggestions";
import { listRadarManagedOpportunities } from "@/lib/opportunities/radar-editorial-client";

const catalogueLength = 30;

function readPage(value: string | undefined) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= 10_000 ? number : 1;
}

async function findCatalogue(area: EditorialArea, page: number, query: string) {
  if (area === "blog") {
    const { posts, pages } = await listAdminPosts(page);
    return {
      available: true,
      hasNext: page < pages,
      items: posts.map((post) => ({ id: String(post.id), title: post.title, detail: statusLabel(post) })),
    };
  }
  const result = await listRadarManagedOpportunities();
  const term = query.toLocaleLowerCase("pt-BR");
  const matches = result.opportunities.filter((item) => `${item.title} ${item.institution}`.toLocaleLowerCase("pt-BR").includes(term));
  return {
    available: result.available,
    hasNext: page * catalogueLength < matches.length,
    items: matches.slice((page - 1) * catalogueLength, page * catalogueLength)
      .map((item) => ({ id: item.id, title: item.title, detail: item.institution })),
  };
}

export default async function EditorialAreaPage({ params, searchParams }: {
  params: Promise<{ area: string }>;
  searchParams: Promise<{ catalogo?: string; pagina?: string; busca?: string }>;
}) {
  const area = editorialArea((await params).area);
  if (!area) notFound();
  const member = await requireEditorialCapability(`${area}.read`);
  const canEdit = hasEditorialCapability(await editorialAccess(member), `${area}.edit`);
  const search = await searchParams;
  const page = readPage(search.pagina);
  const catalogue = readPage(search.catalogo);
  const query = typeof search.busca === "string" ? search.busca.trim().slice(0, 120) : "";
  const areaPath = `${editorialPath}/${area}`;
  const [drafts, live, suggestions] = await Promise.all([
    listEditorialDrafts(area, page), findCatalogue(area, catalogue, query), suggestionStorageReady(),
  ]);
  const link = (draftPage: number, cataloguePage: number) => {
    const queryString = new URLSearchParams({ pagina: String(draftPage), catalogo: String(cataloguePage) });
    if (query) queryString.set("busca", query);
    return `${areaPath}?${queryString}`;
  };

  return <div className={styles.content}>
    <Link data-ap-button="secondary" href={editorialPath}>Voltar à área editorial</Link>
    <AdminPageHeader eyebrow="Área editorial" title={editorialLabels[area]} aside={canEdit ?
      <Link href={`${areaPath}/${suggestions ? "sugestoes/nova" : "novo"}`} data-ap-button="primary">
        {suggestions ? area === "radar" ? "Sugerir oportunidade" : "Sugerir pauta" : area === "radar" ? "Nova oportunidade" : "Novo artigo"}
      </Link> : null} />
    {suggestions ? <p><Link data-ap-button="secondary" href={`${areaPath}/sugestoes`}>Acompanhar sugestões</Link></p> : null}
    <section className={editorStyles.list} aria-labelledby="private-drafts">
      <div className={editorStyles.listHeader}><h2 id="private-drafts">Revisões privadas</h2></div>
      {drafts.rows.length ? drafts.rows.map((draft) => <article className={editorStyles.listRow} key={draft.id}>
        <div><h3><Link href={`${areaPath}/${draft.id}`}>{draft.title}</Link></h3>
          <p>{draft.kind === "pitch" ? "Pauta" : draft.baseId ? "Revisão de conteúdo existente" : "Novo rascunho"} · versão {draft.revision}
            {draft.publicationStatus === "applied" ? area === "blog" ? " · Publicada" : " · Aplicada ao catálogo" : draft.publicationStatus === "pending" ? " · Aguardando confirmação"
              : draft.publicationStatus === "rejected" ? " · Publicação recusada" : ""}</p></div>
      </article>) : <p className={editorStyles.empty}>Ainda não há revisões nesta página.</p>}
    </section>
    {page > 1 || drafts.hasNext ? <nav className={editorStyles.pagination} aria-label="Páginas de revisões">
      {page > 1 ? <Link data-ap-button="secondary" href={link(page - 1, catalogue)}>Anteriores</Link> : <span />}
      {drafts.hasNext ? <Link data-ap-button="secondary" href={link(page + 1, catalogue)}>Próximas</Link> : null}
    </nav> : null}
    <section className={editorStyles.list} aria-labelledby="catalogue-heading">
      <div className={editorStyles.listHeader}><h2 id="catalogue-heading">Conteúdo existente</h2></div>
      {area === "radar" ? <form className={styles.surface} action={areaPath}>
        <label className={styles.field}>Buscar por título ou instituição <input name="busca" defaultValue={query} maxLength={120} /></label>
        <button type="submit" data-ap-button="secondary">Buscar</button>
      </form> : null}
      {!live.available ? <AdminNotice title="Catálogo indisponível" description="As revisões que já foram salvas continuam disponíveis." /> : null}
      {live.available && !live.items.length ? <p className={editorStyles.empty}>Nenhum conteúdo encontrado.</p> : null}
      {live.items.map((item) => <article className={editorStyles.listRow} key={item.id}>
        <div><h3>{item.title}</h3><p>{item.detail}</p></div>
        {canEdit ? <Link data-ap-button="secondary" href={`${areaPath}/novo?base=${encodeURIComponent(item.id)}`} aria-label={`Criar revisão de ${item.title}`}>Criar revisão</Link> : null}
      </article>)}
    </section>
    {catalogue > 1 || live.hasNext ? <nav className={editorStyles.pagination} aria-label="Páginas do catálogo">
      {catalogue > 1 ? <Link data-ap-button="secondary" href={link(page, catalogue - 1)}>Anteriores</Link> : <span />}
      {live.hasNext ? <Link data-ap-button="secondary" href={link(page, catalogue + 1)}>Próximos</Link> : null}
    </nav> : null}
  </div>;
}

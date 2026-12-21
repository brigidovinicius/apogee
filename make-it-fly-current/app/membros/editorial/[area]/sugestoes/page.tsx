import Link from "next/link";
import { notFound } from "next/navigation";
import editorStyles from "@/app/admin/posts/posts.module.css";
import { AdminNotice, AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { editorialAccess, editorialPath, requireEditorialCapability } from "@/lib/editorial/access";
import { editorialArea, hasEditorialCapability } from "@/lib/editorial/permissions";
import { listEditorialSuggestions, suggestionStorageReady } from "@/lib/editorial/suggestions";

export default async function SuggestionsPage({ params, searchParams }: {
  params: Promise<{ area: string }>;
  searchParams: Promise<{ pagina?: string }>;
}) {
  const area = editorialArea((await params).area);
  if (!area) notFound();
  const member = await requireEditorialCapability(`${area}.read`);
  const access = await editorialAccess(member);
  const ready = await suggestionStorageReady();
  const path = `${editorialPath}/${area}/sugestoes`;
  const number = Number((await searchParams).pagina);
  const page = Number.isSafeInteger(number) && number > 0 && number <= 10000 ? number : 1;
  const suggestions = await listEditorialSuggestions(area, page);

  return <div className={styles.content}>
    <Link data-ap-button="secondary" href={`${editorialPath}/${area}`}>Voltar à editoria</Link>
    <AdminPageHeader eyebrow="" title={area === "blog" ? "Sugestões de pauta" : "Sugestões de oportunidade"} aside={
      ready && hasEditorialCapability(access, `${area}.edit`) ? <Link href={`${path}/nova`} data-ap-button="primary">
        {area === "blog" ? "Sugerir pauta" : "Sugerir oportunidade"}</Link> : null
    } />
    {ready ? <section className={editorStyles.list} aria-label="Sugestões registradas">
      {suggestions.rows.length ? suggestions.rows.map(suggestion => <article className={editorStyles.listRow} key={suggestion.id}>
        <div><h3><Link href={`${path}/${suggestion.id}`}>{suggestion.title}</Link></h3>
          <p>{suggestion.state === "draft" ? "Aguardando informações" : suggestion.state === "pending" ? "Aguardando confirmação" : "Encaminhada à fila"}</p></div>
      </article>) : <p className={editorStyles.empty}>Nenhuma sugestão nesta página.</p>}
    </section> : <AdminNotice title="Fila em preparação" description="A base de sugestões precisa ser instalada." />}
    {page > 1 || suggestions.hasNext ? <nav className={editorStyles.pagination} aria-label="Páginas de sugestões">
      {page > 1 ? <Link data-ap-button="secondary" href={`${path}?pagina=${page - 1}`}>Anteriores</Link> : <span />}
      {suggestions.hasNext ? <Link data-ap-button="secondary" href={`${path}?pagina=${page + 1}`}>Próximas</Link> : null}
    </nav> : null}
  </div>;
}

import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PostEditor, type PostEditorFields } from "@/app/admin/posts/post-editor";
import { CatalogueForm, type CatalogueFormItem } from "@/app/admin/radar/catalogue-form";
import { AdminNotice, AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { getAdminPost } from "@/lib/blog/data";
import { blogSlug, categoryLabel } from "@/lib/blog/shared";
import { editorialAccess, editorialPath, requireEditorialCapability } from "@/lib/editorial/access";
import { getEditorialDraft, type DraftBase, type DraftKind, type DraftLocation } from "@/lib/editorial/drafts";
import { blogDraftSchema, editorialId, pitchSchema, radarDraftSchema } from "@/lib/editorial/forms";
import { editorialArea, hasEditorialCapability } from "@/lib/editorial/permissions";
import { radarPublicationAvailable } from "@/lib/editorial/radar-publication";
import { suggestionStorageReady } from "@/lib/editorial/suggestions";
import { catalogueApplicants, catalogueApplicationRoutes, catalogueBenefits } from "@/lib/opportunities/catalogue-labels";
import { listRadarEditorialSources, listRadarManagedOpportunities } from "@/lib/opportunities/radar-editorial-client";
import { AREAS, OPPORTUNITY_CATEGORIES, SUBTYPES } from "@/lib/opportunities/vocabulary";
import { publishRevision, saveBlogDraft, saveRadarDraft } from "../../actions";
import { PitchForm } from "./pitch-form";

const publicationMessages: Readonly<Record<string, string>> = {
  confirm: "Confirme a publicação da versão salva.",
  stale: "O conteúdo de origem ou a revisão mudou. Confira a versão atual antes de publicar.",
  incomplete: "Complete os campos obrigatórios da revisão antes de publicar.",
  slug: "O endereço do artigo precisa ser válido, disponível e igual ao endereço atual quando o artigo já estiver no ar.",
  review: "O Blog exige revisão factual antes de publicar este conteúdo.",
  scheduled: "Este artigo tem publicação futura agendada.",
  disabled: "A publicação pelo Radar está indisponível.",
};
const radarStatuses = {
  open: "Inscrições abertas", upcoming: "Abertura futura confirmada",
  closed: "Inscrições encerradas", result_published: "Resultado publicado",
};

function labelFor(labels: Readonly<Record<string, string>>, value: string) {
  return Object.hasOwn(labels, value) ? labels[value] : value;
}

function SavedRevision({ kind, payload }: { kind: DraftKind; payload: unknown }) {
  let fields: [string, string][] = [];
  let body = "";
  if (kind === "article") {
    const result = blogDraftSchema.safeParse(payload);
    if (result.success) {
      const data = result.data;
      fields = [["Título", data.title], ["Endereço", `/blog/${blogSlug(data.slug || data.title)}`],
        ["Categoria", categoryLabel(data.category)], ["Resumo", data.excerpt], ["Título SEO", data.seoTitle],
        ["Descrição SEO", data.seoDescription], ["Palavra-chave", data.focusKeyword], ["Vídeo", data.videoUrl],
        ["Destaque", data.featured ? "Sim" : "Não"], ["Indexação", data.seoNoIndex ? "Desativada" : "Ativada"]];
      body = data.body;
    }
  } else if (kind === "opportunity") {
    const result = radarDraftSchema.safeParse(payload);
    if (result.success) {
      const data = result.data;
      fields = [["Título", data.title], ["Instituição", data.institution], ["Fonte oficial", data.officialUrl],
        ["Tipo de benefício", labelFor(catalogueBenefits, data.benefitType)], ["Público", labelFor(catalogueApplicants, data.applicantType)],
        ["Como se inscrever", labelFor(catalogueApplicationRoutes, data.applicationRoute)],
        ["Inscrições", radarStatuses[data.opportunityStatus]], ["Prazo", data.deadlineAt || (data.deadlinePrecision === "continuous_flow" ? "Fluxo contínuo" : "Não informado")],
        ["Início do evento", data.eventStartsAt], ["Localidade", [data.cityName, data.stateCode].filter(Boolean).join(", ")],
        ["Elegibilidade nacional", data.nationallyEligible ? "Sim" : "Não"], ["Curso", data.isCourse ? "Sim" : "Não"],
        ["Categorias", OPPORTUNITY_CATEGORIES.filter(({ id }) => data.categories.includes(id)).map(({ label }) => label).join(", ")],
        ["Categoria principal", OPPORTUNITY_CATEGORIES.find(({ id }) => id === data.discovery.primaryType)?.label ?? ""],
        ["Subtipo", data.discovery.subtype ? SUBTYPES[data.discovery.subtype] : ""],
        ["Áreas", data.discovery.areas.map((area) => AREAS[area]).join(", ")],
        ["Benefício", data.amountText], ["Requisitos", data.requirementsText], ["Evidência na fonte", data.evidenceExcerpt]];
      for (const edition of data.discovery.editions) {
        for (const stage of edition.stages) fields.push(["Etapa", [edition.name, stage.name, stage.start, stage.end, stage.sourceUrl].filter(Boolean).join(" · ")]);
      }
    }
  } else {
    const result = pitchSchema.safeParse(payload);
    if (result.success) fields = [["Título", result.data.title], ["Fonte", result.data.source], ["Justificativa", result.data.rationale]];
  }
  if (!fields.length) return <AdminNotice title="Revisão indisponível" description="Os dados salvos não puderam ser carregados." />;
  return <section className={styles.surface} aria-labelledby="saved-revision">
    <h2 id="saved-revision">Conteúdo da versão salva</h2>
    <dl className={styles.radarSourceDetails}>
      {fields.filter(([, value]) => value).map(([label, value], index) => <div key={`${label}:${index}`}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {body ? <div className={styles.catalogueForm}>
      <label className={styles.field}>Texto do artigo<textarea readOnly value={body} rows={12} /></label>
    </div> : null}
  </section>;
}

async function RadarDraftEditor({ draft, source, payload }: { draft: DraftLocation | null; source: string | null; payload: unknown }) {
  const [catalogue, officialSources] = await Promise.all([
    source && !draft ? listRadarManagedOpportunities() : null,
    listRadarEditorialSources(),
  ]);
  if (catalogue && !catalogue.available) return <AdminNotice title="Catálogo indisponível" description="Tente abrir a oportunidade novamente em instantes." />;
  const original = catalogue?.opportunities.find((item) => item.id === source);
  if (source && !draft && !original) notFound();
  const base: DraftBase | null = original ? { id: original.id, revision: original.version } : null;
  const sources = officialSources.sources.filter((item) => item.active && item.verificationStatus === "verified")
    .map((item) => ({ id: item.id, name: item.name }));
  let item: CatalogueFormItem | undefined = original;
  if (draft) {
    const result = radarDraftSchema.safeParse(payload);
    if (!result.success) return <AdminNotice title="Revisão indisponível" description="Os dados salvos não puderam ser carregados." />;
    const values = result.data;
    item = {
      ...values,
      id: source ?? "",
      version: draft.revision,
      evidence: { opportunity_status: { source_url: values.officialUrl, excerpt: values.evidenceExcerpt } },
    };
  }
  if (item && !sources.some((entry) => entry.id === item.officialSourceId)) {
    sources.push({ id: item.officialSourceId, name: item.officialSourceId });
  }
  if (!sources.length) return <AdminNotice title="Fontes indisponíveis" description="As fontes oficiais precisam estar disponíveis para criar uma oportunidade." />;

  const location = draft ?? { id: randomUUID(), revision: 0 };
  return <CatalogueForm item={item} sources={sources} draftAction={saveRadarDraft.bind(null, location, base)} />;
}

async function BlogDraftEditor({ draft, source, payload }: { draft: DraftLocation | null; source: string | null; payload: unknown }) {
  const current = source ? await getAdminPost(Number(source)) : null;
  if (source && !current && !draft) notFound();
  const base: DraftBase | null = current && !draft ? { id: String(current.id), revision: current.revision } : null;
  let fields: PostEditorFields | null = current;
  if (draft) {
    const result = blogDraftSchema.safeParse(payload);
    if (!result.success) return <AdminNotice title="Revisão indisponível" description="Os dados salvos não puderam ser carregados." />;
    fields = {
      ...result.data,
      id: current?.id ?? null,
      revision: draft.revision,
      coverMediaId: current?.coverMediaId ?? null,
      publishedAt: current?.publishedAt ?? null,
      scheduledAt: current?.scheduledAt ?? null,
      status: "draft",
    };
  }

  const location = draft ?? { id: randomUUID(), revision: 0 };
  return <PostEditor post={fields} draftAction={saveBlogDraft.bind(null, location, base)} />;
}

export default async function EditorialDraftPage({ params, searchParams }: {
  params: Promise<{ area: string; id: string }>;
  searchParams: Promise<{ base?: string; tipo?: string; salvo?: string; publicacao?: string }>;
}) {
  const { area: rawArea, id } = await params;
  const area = editorialArea(rawArea);
  if (!area || (id !== "novo" && !editorialId.test(id))) notFound();
  const member = await requireEditorialCapability(`${area}.read`);
  const access = await editorialAccess(member);
  const query = await searchParams;
  const saved = id === "novo" ? null : await getEditorialDraft(area, id);
  if (id !== "novo" && !saved) notFound();
  const source = saved ? saved.baseId : typeof query.base === "string" ? query.base : null;
  if (source !== null && (area === "radar" ? !editorialId.test(source) : !/^[1-9]\d{0,9}$/.test(source) || Number(source) > 2147483647)) notFound();
  if (!saved) await requireEditorialCapability(`${area}.${source ? "edit" : "create"}`);
  const draft = saved ? { id: saved.id, revision: saved.revision } : null;
  const areaPath = `${editorialPath}/${area}`;
  const suggestions = await suggestionStorageReady();
  if (!saved && !source && suggestions) redirect(`${areaPath}/sugestoes/nova`);
  const pitch = area === "blog" && (saved?.kind === "pitch" || (!saved && !source && query.tipo === "pauta"));
  const title = pitch ? "Pauta do Blog" : source ? "Revisão de conteúdo" : area === "radar" ? "Nova oportunidade" : "Novo artigo";
  const pitchData = pitchSchema.safeParse(saved?.payload);
  const publication = saved?.publicationStatus;
  const canEdit = hasEditorialCapability(access, `${area}.edit`) && publication !== "pending" && publication !== "applied";
  const canPublish = Boolean(draft && !pitch && hasEditorialCapability(access, `${area}.publish`));
  const message = query.publicacao && Object.hasOwn(publicationMessages, query.publicacao)
    ? publicationMessages[query.publicacao] : null;

  return <div className={styles.content}>
    <Link data-ap-button="secondary" href={areaPath}>Voltar à editoria</Link>
    <AdminPageHeader eyebrow="Área editorial" title={title} description={saved ? `Versão ${saved.revision}` : undefined} />
    {query.salvo === "1" && saved ? <p role="status">Revisão salva.</p> : null}
    {publication === "applied" ? <p role="status">{area === "blog" ? "Esta versão foi publicada." : "Esta versão foi aplicada ao catálogo."}</p> : null}
    {publication === "pending" ? <p role="status">O Radar ainda não confirmou a publicação desta versão.</p> : null}
    {publication === "rejected" ? <p role="status">O Radar recusou a publicação. Confira os dados e a versão de origem.</p> : null}
    {message ? <p role="alert">{message}</p> : null}
    {suggestions && pitch && draft && canEdit ? <p><Link href={`${areaPath}/sugestoes/nova?origem=${draft.id}`} data-ap-button="secondary">Encaminhar para apuração</Link></p> : null}
    {saved && (!canEdit || canPublish) ? <SavedRevision kind={saved.kind} payload={saved.payload} /> : null}
    {canPublish && draft && publication !== "applied" && publication !== "rejected" ?
      area === "radar" && !radarPublicationAvailable() ?
        <AdminNotice title="Publicação indisponível" description="A conexão de publicação com o Radar ainda não está disponível." />
        : <form action={publishRevision.bind(null, area, draft)} className={styles.radarAuditForm}>
          <label><input type="checkbox" name="confirmar" required /> Confirmo a publicação da versão {draft.revision} exibida acima.</label>
          <div><button type="submit" data-ap-button="primary">
            {publication === "pending" ? "Confirmar publicação com o Radar" : `Publicar versão ${draft.revision}`}
          </button></div>
        </form>
      : null}
    {canEdit ? pitch ? <PitchForm draft={draft ?? { id: randomUUID(), revision: 0 }} pitch={pitchData.success ? pitchData.data : null} />
      : area === "radar" ? <RadarDraftEditor draft={draft} source={source} payload={saved?.payload} />
      : <BlogDraftEditor draft={draft} source={source} payload={saved?.payload} /> : null}
  </div>;
}

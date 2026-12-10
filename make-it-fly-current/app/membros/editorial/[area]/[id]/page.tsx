import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostEditor, type PostEditorFields } from "@/app/admin/posts/post-editor";
import { CatalogueForm, type CatalogueFormItem } from "@/app/admin/radar/catalogue-form";
import { AdminNotice, AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { getAdminPost } from "@/lib/blog/data";
import { editorialPath, requireEditorialCapability } from "@/lib/editorial/access";
import { getEditorialDraft, type DraftBase, type DraftLocation } from "@/lib/editorial/drafts";
import { blogDraftSchema, editorialId, pitchSchema, radarDraftSchema } from "@/lib/editorial/forms";
import { editorialArea } from "@/lib/editorial/permissions";
import { listRadarEditorialSources, listRadarManagedOpportunities } from "@/lib/opportunities/radar-editorial-client";
import { saveBlogDraft, saveRadarDraft } from "../../actions";
import { PitchForm } from "./pitch-form";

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
  searchParams: Promise<{ base?: string; tipo?: string; salvo?: string }>;
}) {
  const { area: rawArea, id } = await params;
  const area = editorialArea(rawArea);
  if (!area || (id !== "novo" && !editorialId.test(id))) notFound();
  await requireEditorialCapability(`${area}.read`);
  const query = await searchParams;
  const saved = id === "novo" ? null : await getEditorialDraft(area, id);
  if (id !== "novo" && !saved) notFound();
  const source = saved ? saved.baseId : typeof query.base === "string" ? query.base : null;
  if (source !== null && (area === "radar" ? !editorialId.test(source) : !/^[1-9]\d{0,9}$/.test(source) || Number(source) > 2147483647)) notFound();
  await requireEditorialCapability(`${area}.${saved || source ? "edit" : "create"}`);
  const draft = saved ? { id: saved.id, revision: saved.revision } : null;
  const areaPath = `${editorialPath}/${area}`;
  const pitch = area === "blog" && (saved?.kind === "pitch" || (!saved && !source && query.tipo === "pauta"));
  const title = pitch ? "Pauta do Blog" : source ? "Revisão de conteúdo" : area === "radar" ? "Nova oportunidade" : "Novo artigo";
  const pitchData = pitchSchema.safeParse(saved?.payload);

  return <div className={styles.content}>
    <Link href={areaPath}>Voltar à editoria</Link>
    <AdminPageHeader eyebrow="Área editorial" title={title} description={saved ? `Versão ${saved.revision}` : undefined} />
    {query.salvo === "1" && saved ? <p role="status">Revisão salva.</p> : null}
    {pitch ? <PitchForm draft={draft ?? { id: randomUUID(), revision: 0 }} pitch={pitchData.success ? pitchData.data : null} />
      : area === "radar" ? <RadarDraftEditor draft={draft} source={source} payload={saved?.payload} />
      : <BlogDraftEditor draft={draft} source={source} payload={saved?.payload} />}
  </div>;
}

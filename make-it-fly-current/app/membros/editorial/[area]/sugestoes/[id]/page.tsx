import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminNotice, AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { taxonomy } from "@/lib/blog/corroboration.mjs";
import { pipelineReason } from "@/lib/blog/pipeline-validation";
import { editorialAccess, editorialPath, requireEditorialCapability } from "@/lib/editorial/access";
import { getEditorialDraft } from "@/lib/editorial/drafts";
import { editorialId, pitchSchema } from "@/lib/editorial/forms";
import { editorialArea, hasEditorialCapability } from "@/lib/editorial/permissions";
import { getEditorialSuggestion, suggestionStorageReady } from "@/lib/editorial/suggestions";
import { retryRadarSuggestion } from "../actions";
import { SuggestionForm } from "./suggestion-form";

const issues: Record<string, string> = {
  needs_blog_details: "Complete a referência inicial, a data e a área para encaminhar a pauta à apuração.",
  needs_source: "Indique uma página de uma fonte já verificada pela equipe.",
  source_date: "Informe a data de uma referência recente para a fila automática de notícias. A sugestão fica disponível para curadoria.",
  invalid_title: "Informe um título legível com pelo menos cinco caracteres.",
  blog_unavailable: "A fila do Blog está indisponível. A sugestão está salva e pode ser reenviada.",
  radar_unavailable: "A conexão com a fila do Radar está indisponível. A sugestão está salva e pode ser reenviada.",
};
const pipelineStates: Record<string, string> = {
  queued: "Na fila", processing: "Em verificação", researching: "Em apuração", drafting: "Em produção",
  blocked: "Retida", processed: "Verificação concluída", scheduled: "Agendada", published: "Publicada",
};
const radarReasons: Record<string, string> = {
  scope_unverified: "A fonte oficial ou a abrangência precisa ser confirmada.",
  target_unavailable: "A fonte deixou de estar disponível para a fila.",
  source_unavailable: "A fonte deixou de atender aos critérios de verificação.",
  invalid_deadline: "O prazo não foi confirmado ou já encerrou.",
  missing_evidence: "A página oficial precisa sustentar as informações da ficha.",
  irrelevant_link: "O link não identifica uma oportunidade individual.",
  listing_or_ambiguous: "O link aponta para uma listagem ou para uma página ambígua.",
  candidate_unconfirmed: "Os dados extraídos precisam de confirmação.",
  national_scope_unconfirmed: "A fonte precisa confirmar a abrangência nacional.",
};
const topics = Object.entries(taxonomy).flatMap(([category, group]) => [
  { value: category, label: group.label },
  ...Object.entries(group.subcategories).map(([key, label]) => ({ value: `${category}:${key}`, label: `${group.label} / ${label}` })),
]);

export default async function SuggestionPage({ params, searchParams }: {
  params: Promise<{ area: string; id: string }>;
  searchParams: Promise<{ origem?: string; anterior?: string }>;
}) {
  const { area: rawArea, id } = await params;
  const area = editorialArea(rawArea);
  if (!area || (id !== "nova" && !editorialId.test(id))) notFound();
  const member = await requireEditorialCapability(id === "nova" ? `${area}.edit` : `${area}.read`);
  const path = `${editorialPath}/${area}/sugestoes`;
  if (!await suggestionStorageReady()) return <div className={styles.content}>
    <Link data-ap-button="secondary" href={`${editorialPath}/${area}`}>Voltar à editoria</Link>
    <AdminNotice title="Fila em preparação" description="O envio de sugestões ficará disponível após a instalação da base editorial." />
  </div>;
  const detail = id === "nova" ? null : await getEditorialSuggestion(area, id);
  if (id !== "nova" && !detail) notFound();
  const suggestion = detail?.suggestion;
  const pipeline = detail?.pipeline;
  const access = await editorialAccess(member);
  const canEdit = hasEditorialCapability(access, `${area}.edit`);
  const { origem: origin, anterior: previous } = await searchParams;
  const oldDraft = area === "blog" && id === "nova" && origin && editorialId.test(origin) ? await getEditorialDraft(area, origin) : null;
  const legacy = oldDraft?.kind === "pitch" ? pitchSchema.safeParse(oldDraft.payload) : null;
  const former = legacy?.success ? legacy.data : undefined;
  const prior = id === "nova" && previous && editorialId.test(previous) ? (await getEditorialSuggestion(area, previous))?.suggestion : null;
  const initial = suggestion ?? prior;
  const fields = { title: initial?.title ?? former?.title ?? "", rationale: initial?.rationale ?? former?.rationale ?? "",
    sourceUrl: suggestion?.source_url ?? former?.source ?? "", sourceDate: suggestion?.source_date ?? "", topic: initial?.blog_topic ?? "" };
  const message = suggestion?.issue && Object.hasOwn(issues, suggestion.issue) ? issues[suggestion.issue] : null;
  const state = pipeline ? pipelineStates[pipeline.state] : suggestion?.state === "queued" ? "Encaminhada à fila"
    : suggestion?.state === "pending" ? "Aguardando confirmação do Radar" : "Aguardando informações";
  const reason = pipeline?.reason && (pipeline.state === "blocked" || pipeline.state === "researching") ?
    area === "blog" ? pipelineReason(pipeline.reason) : radarReasons[pipeline.reason] ?? "Confira os dados da fonte oficial." : null;
  const editable = canEdit && (!suggestion || suggestion.state === "draft");

  return <div className={styles.content}>
    <Link data-ap-button="secondary" href={path}>Voltar às sugestões</Link>
    <AdminPageHeader eyebrow="" title={suggestion?.title ?? (area === "blog" ? "Sugerir pauta" : "Sugerir oportunidade")} />
    {suggestion ? <AdminNotice title={state} description={message ?? reason ?? (suggestion.state === "queued" && !pipeline
      ? "Ainda não foi possível consultar o andamento da fila. Recarregue a página para tentar novamente."
      : "A sugestão está salva na Área Editorial.")} /> : null}
    {editable ? <SuggestionForm area={area} location={suggestion ? { id: suggestion.id, revision: suggestion.revision } : { id: randomUUID(), revision: 0 }}
      fields={fields} topics={topics} />
      : <section className={styles.surface} aria-label="Detalhes da sugestão">
        <p>{fields.rationale}</p>
        {fields.sourceUrl ? <dl className={styles.radarSourceDetails}><div><dt>Fonte enviada</dt><dd>{fields.sourceUrl}</dd></div></dl> : null}
      </section>}
    {suggestion?.state === "pending" && canEdit ? <form action={retryRadarSuggestion.bind(null, { id: suggestion.id, revision: suggestion.revision })}>
      <button type="submit" data-ap-button="primary">Confirmar envio ao Radar</button>
    </form> : null}
    {suggestion && pipeline?.state === "blocked" && canEdit ? <p>
      <Link href={`${path}/nova?anterior=${suggestion.id}`} data-ap-button="secondary">Enviar com outra fonte</Link>
    </p> : null}
  </div>;
}

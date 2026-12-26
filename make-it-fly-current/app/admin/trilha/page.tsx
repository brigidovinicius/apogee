import Link from "next/link";
import { invoicePublished } from "@/lib/deliverables/invoice-package";
import { adminDeliverables } from "@/lib/deliverables/store";
import { FIRST_DEPLOY_GUIDE, firstDeployActivityIds } from "@/lib/deliverables/first-deploy-guide";
import { DeliverableEditor } from "@/components/community/deliverable-editor";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import styles from "@/components/community/deliverables.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Trilha inicial" };
type Props = { searchParams: Promise<{ pacote?: string }> };

export default async function LearningAdmin({ searchParams }: Props) {
  const { tracks, modules, activities } = await adminDeliverables();
  const published = await invoicePublished();
  const { pacote } = await searchParams;
  return <div className={styles.admin}><AdminPageHeader title="Trilha inicial" description="Equipe IA está disponível para assinantes. Os capítulos de projeto e nota fiscal estão em prévia administrativa." />
    <h2 id="nota-fiscal">Capítulo 3 · Gerar NF com IA</h2>
    <section className={styles.card} data-ap-card="" aria-labelledby="nota-fiscal">
      <p role="status">{published ? "Aula disponível somente para revisão administrativa." : "Conteúdo pendente na Trilha de Implementação."}</p>
      {pacote === "invalido" && <p role="alert">O arquivo não corresponde à versão aprovada. Selecione o ZIP original, sem alterações.</p>}
      {pacote === "erro" && <p role="alert">Não foi possível salvar a alteração. Verifique o armazenamento do site e tente novamente.</p>}
      {published ? <>
        <Link href="/membros/trilha/nota-fiscal/aula" prefetch={false} target="_top" data-ap-button="secondary">Ver aula</Link>
        <details>
          <summary data-ap-disclosure="">Remover a prévia da aula</summary>
          <p>Para restaurar a prévia, você precisará do ZIP original. O progresso salvo neste navegador será mantido.</p>
          <form action="/admin/trilha/nota-fiscal" method="post">
            <button type="submit" name="acao" value="ocultar" data-ap-button="secondary">Confirmar e ocultar aula</button>
          </form>
        </details>
      </> : (
        <form className={styles.editor} action="/admin/trilha/nota-fiscal" method="post" encType="multipart/form-data">
          <label htmlFor="pacote">Pacote privado da aula (.zip)</label>
          <input id="pacote" name="pacote" type="file" accept=".zip" required />
          <p>O envio permite que administradores revisem o vídeo, o guia e os materiais. A aula continua indisponível para assinantes.</p>
          <button type="submit" name="acao" value="publicar" data-ap-button="primary">Salvar prévia administrativa</button>
        </form>
      )}
    </section>
    <h2>Trilhas</h2><details><summary data-ap-disclosure="">Nova trilha</summary><DeliverableEditor kind="track" /></details>
    {tracks.map(t => <details key={t.id}><summary data-ap-disclosure="">{t.name} · {t.status}</summary><DeliverableEditor kind="track" values={{ id: t.id, revision: t.revision ?? "", name: t.name, description: t.description, status: t.status, sortOrder: String(t.sort_order) }} /></details>)}
    <h2>Módulos</h2>{!tracks.length ? <p>Crie uma trilha antes de incluir módulos.</p> : <details><summary data-ap-disclosure="">Novo módulo</summary><DeliverableEditor kind="module" choices={tracks} /></details>}
    {modules.map(m => <details key={m.id}><summary data-ap-disclosure="">{m.name} · {m.status}</summary><DeliverableEditor kind="module" choices={tracks} values={{ id: m.id, revision: m.revision ?? "", trackId: m.track_id, name: m.name, description: m.description, deliverable: m.deliverable, status: m.status, sortOrder: String(m.sort_order) }} /></details>)}
    <h2 id="atividades">Atividades</h2>{!modules.length ? <p>Crie um módulo antes de incluir atividades.</p> : <details><summary data-ap-disclosure="">Nova atividade</summary><DeliverableEditor kind="activity" choices={modules} /></details>}
    {activities.map(a => <details key={a.id} id={`atividade-${a.id}`}>
      <summary data-ap-disclosure="">{a.name} · {a.status}</summary>
      {firstDeployActivityIds.some(id => id === a.id) ? <p><Link href={FIRST_DEPLOY_GUIDE.href}>{FIRST_DEPLOY_GUIDE.title}</Link> · Guia interativo</p> : null}
      <DeliverableEditor kind="activity" choices={modules} values={{ id: a.id, revision: a.revision ?? "", moduleId: a.module_id, name: a.name, instructions: a.instructions, resourceUrl: a.resource_url, status: a.status, sortOrder: String(a.sort_order) }} />
    </details>)}
  </div>;
}

import Link from "next/link";
import { AdminNotice, AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { editorialPath, listEditorialGrants, requireEditorialManager } from "@/lib/editorial/access";
import { editorialAreas, editorialLabels } from "@/lib/editorial/permissions";
import { manageEditorialAccess } from "./actions";

const messages: Record<string, string> = {
  changed: "Acesso atualizado.",
  unchanged: "O acesso solicitado já estava nesse estado.",
  invalid_account: "Informe o e-mail de uma conta de membro ativa e verificada.",
};

export default async function EditorialAccessPage({ searchParams }: { searchParams: Promise<{ resultado?: string }> }) {
  const { access } = await requireEditorialManager();
  const grants = await listEditorialGrants();
  const status = (await searchParams).resultado;
  const message = status && Object.hasOwn(messages, status) ? messages[status] : null;

  return <div className={styles.content}>
    <Link href={editorialPath}>Voltar à área editorial</Link>
    <AdminPageHeader eyebrow="Área editorial" title="Acessos editoriais" description="Gerencie quem pode criar e editar revisões em cada editoria." />
    {message ? <p role="status">{message}</p> : null}
    {!access.ready ? <AdminNotice title="Área em preparação" description="A base editorial ainda precisa ser instalada." /> : <>
      <form action={manageEditorialAccess} className={`${styles.surface} ${styles.catalogueForm}`}>
        <input type="hidden" name="action" value="grant" />
        <label className={styles.field}>E-mail de membro <input type="email" name="email" autoComplete="off" required maxLength={320} /></label>
        <div className={styles.field}><label htmlFor="editorial-grant-area">Editoria</label><select id="editorial-grant-area" name="area" required>
          {editorialAreas.map((area) => <option value={area} key={area}>{editorialLabels[area]}</option>)}
        </select></div>
        <button type="submit" data-ap-button="primary">Conceder acesso</button>
      </form>
      <section className={styles.surface} aria-labelledby="editorial-access-list">
        <h2 id="editorial-access-list">Atribuições atuais</h2>
        {grants.length ? <ul className={styles.radarSourceList}>{grants.map((grant) => {
          const area = grant.role === "radar_editor" ? "radar" : "blog";
          return <li key={`${grant.userId}-${grant.role}`} className={styles.surface}>
            <p><strong>{grant.name}</strong> · {grant.email} · {editorialLabels[area]}</p>
            <form action={manageEditorialAccess}>
              <input type="hidden" name="action" value="revoke" />
              <input type="hidden" name="userId" value={grant.userId} />
              <input type="hidden" name="area" value={area} />
              <button type="submit" data-ap-button="secondary" aria-label={`Revogar acesso de ${grant.name} a ${editorialLabels[area]}`}>Revogar</button>
            </form>
          </li>;
        })}</ul> : <p>Nenhuma atribuição registrada.</p>}
      </section>
    </>}
  </div>;
}

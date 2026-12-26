import Link from "next/link";
import { interfaceText } from "@/lib/presentation-text.mjs";
import { AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { listAdminUsers, type AdminUserFilter } from "@/lib/admin/data";

export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function roleFilter(value: string | undefined): AdminUserFilter {
  return value === "member" || value === "admin" ? value : "all";
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ busca?: string | string[]; papel?: string | string[]; pagina?: string | string[] }>;
}) {
  const params = await searchParams;
  const filter = roleFilter(typeof params.papel === "string" ? params.papel : undefined);
  const result = await listAdminUsers(typeof params.busca === "string" ? params.busca : "", filter, params.pagina);

  function pageHref(page: number) {
    const query = new URLSearchParams();
    if (result.search) query.set("busca", result.search);
    if (filter !== "all") query.set("papel", filter);
    if (page > 1) query.set("pagina", String(page));
    const search = query.toString();
    return "/admin/usuarios" + (search ? "?" + search : "") + "#users-result-title";
  }

  return (
    <div className={styles.content}>
      <AdminPageHeader
        title="Usuários"
        description="Consulta administrativa mínima das contas. Dados privados de candidatura, documentos, notas, tokens e senhas não fazem parte desta superfície."
        aside={<span className={styles.dataBadge}>{result.total} {result.total === 1 ? "conta" : "contas"}</span>}
      />

      <nav aria-label="Usuários">
        <Link data-ap-button="secondary" className={styles.secondaryButton} href="/admin/usuarios" aria-current="page">Contas</Link>{" "}
        <Link data-ap-button="secondary" className={styles.secondaryButton} href="/admin/usuarios/perfis">Perfis e atividade</Link>
      </nav>
      <form className={styles.filters} method="get" role="search">
        <label className={styles.field}>
          <span>Buscar por nome, usuário ou e-mail</span>
          <input name="busca" type="search" defaultValue={result.search} maxLength={80} />
        </label>
        <label className={styles.field}>
          <span>Papel</span>
          <select name="papel" defaultValue={filter}>
            <option value="all">Todos</option>
            <option value="member">Membros</option>
            <option value="admin">Administradores</option>
          </select>
        </label>
        <button data-ap-button="primary" className={styles.button} type="submit">Aplicar filtros</button>
      </form>

      {result.users.length > 0 ? (
        <section aria-labelledby="users-result-title">
          <div className={styles.surfaceHeader}>
            <div>
              <p className={styles.sectionEyebrow}>Resultado</p>
              <h2 className={styles.userResultsTitle} id="users-result-title" tabIndex={-1}>Contas encontradas</h2>
              {result.page === 1 && result.pageCount > 1 ? <p>Mostrando as 50 contas mais recentes deste filtro.</p> : null}
            </div>
          </div>
          <ul className={styles.userList}>
            {result.users.map((account) => (
              <li key={account.id}>
                <details className={styles.userListItem}>
                  <summary data-ap-disclosure="">
                    <span className={styles.avatar} aria-hidden>{initials(account.name)}</span>
                    <span className={styles.userIdentity}>
                      <strong>{interfaceText(account.name)}</strong>
                      <span>{account.username ? `@${account.username}` : "Sem nome de usuário"}</span>
                    </span>
                    <span className={styles.roleBadge}>{account.role === "admin" ? "Administrador" : "Membro"}</span>
                    <span className={styles.verifiedState}>{account.emailVerified ? "E-mail verificado" : "E-mail não verificado"}</span>
                    <time dateTime={account.createdAt.toISOString()}>{dateTime.format(account.createdAt)}</time>
                  </summary>
                  <dl className={styles.userDetails}>
                    <div>
                      <dt>E-mail</dt>
                      <dd>{account.email}</dd>
                    </div>
                    <div>
                      <dt>Papel atual</dt>
                      <dd>{account.role === "admin" ? "Administrador" : "Membro"}</dd>
                    </div>
                    <div>
                      <dt>Conta criada</dt>
                      <dd>{dateTime.format(account.createdAt)}</dd>
                    </div>
                    <div><dt>Ficha</dt><dd><Link data-ap-button="secondary" prefetch={false} className={styles.textLink}
                      href={"/admin/usuarios/perfis/" + encodeURIComponent(account.id)}
                      aria-label={"Ver perfil de " + account.name}>Ver perfil</Link></dd></div>
                  </dl>
                </details>
              </li>
            ))}
          </ul>
          {result.pageCount > 1 ? (
            <nav className={styles.userPagination} aria-label="Paginação">
              <span>Página {result.page} de {result.pageCount}</span>
              <div>
                {result.page > 1 ? <Link data-ap-button="secondary" className={styles.secondaryButton} href={pageHref(result.page - 1)}>Anterior</Link> : null}
                {result.page < result.pageCount ? <Link data-ap-button="secondary" className={styles.secondaryButton} href={pageHref(result.page + 1)}>Próxima</Link> : null}
              </div>
            </nav>
          ) : null}
        </section>
      ) : (
        <section className={styles.emptyState} role="status">
          <div className={styles.stateCard}>
            <h2>Não há contas com estes filtros.</h2>
            <p>Revise a busca ou selecione outro papel.</p>
          </div>
        </section>
      )}
    </div>
  );
}

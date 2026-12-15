import Link from "next/link";
import { AdminNotice, AdminPageHeader, MetricCard, adminStyles as styles } from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/admin/access";
import { getSql } from "@/lib/members/db";

export const dynamic = "force-dynamic";

const groups = [
  ["Iscas",["trap_hit","config_denied"]],
  ["Autenticação e acessos recusados",["login_failed","factor_failed","object_denied","admin_denied","scope_denied"]],
  ["Alterações de acesso",["role_changed","management_changed","factor_changed","account_blocked"]],
  ["Alertas de pagamento",["stripe_invalid","payment_mismatch","payment_error","payment_orphan","checkout_invalid"]],
  ["Arquivos, navegador e tráfego",["upload_denied","traffic_limited","csp_violation"]],
  ["Exportações preparadas",["export_ready"]],
] as const;

export default async function SecurityPage() {
  await requireAdmin("/admin/seguranca");
  const sql = getSql();
  const [queue]=await sql`select pending,discarded,last_drop from apogee_security.queue_size`;
  const [health] = await sql`select count(*) filter(where delivered_at is null)::int as waiting,
    count(*) filter(where delivered_at is null and occurred_at<now()-interval '5 minutes')::int as late,
    max(delivered_at) as last_delivery from apogee_security.outbox`;
  const rows=await sql`select kind,count(*)::int as n from apogee_security.outbox
    where occurred_at>now()-interval '24 hours' group by kind`;
  const counts=new Map(rows.map(row=>[String(row.kind),Number(row.n)]));
  const delivery=health.last_delivery ? new Date(health.last_delivery).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}) : null;
  return <div className={styles.content}>
    <AdminPageHeader title="Segurança" description="Eventos das últimas 24 horas. As contagens incluem tentativas bloqueadas e podem ser limitadas durante picos."
      aside={<Link className={styles.secondaryButton} href="/admin/confirmar">Confirmar identidade</Link>}/>
    <AdminNotice tone={health.late || !delivery ? "attention":"neutral"}
      title={health.late ? "Há registros com mais de cinco minutos de atraso" : delivery ? "Envio ao coletor" : "Envio ainda não confirmado"}
      description={`${health.waiting} na fila. ${delivery? "Última entrega em "+delivery+" (Brasília). ":""}A confirmação de leitura dos alertas é feita no monitor externo.`}/>
    {Number(queue.discarded)>0 && <AdminNotice tone="attention" title="Houve descarte de eventos"
      description={`${queue.discarded} descartados desde a ativação. Confira a capacidade e o período de monitoramento afetado.`}/>}
    <section className={styles.metrics} aria-label="Eventos por categoria">
      {groups.map(([name,kinds])=><MetricCard key={name} label={name}
        value={String(kinds.reduce((total,kind)=>total+(counts.get(kind)??0),0))}/>)}
    </section>
    <AdminNotice title="Como interpretar" description="Uma tentativa bloqueada pode ser um erro de uso. Confira a sequência dos eventos no monitor externo antes de concluir que houve invasão."/>
  </div>;
}

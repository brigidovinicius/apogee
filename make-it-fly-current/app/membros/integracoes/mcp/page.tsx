import { MemberPageHero } from "@/components/members/member-page-hero";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSignedInMember } from "@/lib/members/dal";
import { mcpEnabled, mcpResource } from "@/lib/mcp/config";
import { listMcpConnections } from "@/lib/mcp/connections";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { McpSetup } from "@/components/members/mcp-setup";
import { disconnectMcp, decideMcpChange } from "./actions";
import { pendingChange } from "@/lib/mcp/confirm";
import styles from "@/components/members/members.module.css";

export const metadata: Metadata = { title: "Conexões de IA", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function McpConnectionsPage({ searchParams }: { searchParams: Promise<{ desconectado?: string; provedor?: string; confirmar?:string; resultado?:string }> }) {
  if (!mcpEnabled()) notFound();
  const params = await searchParams;
  const member = await requireSignedInMember(`/membros/integracoes/mcp${params.provedor === "claude" ? "?provedor=claude#claude" : ""}`);
  const connections = await listMcpConnections(member.id);
  const pending=params.confirmar ? await pendingChange(member.id,params.confirmar) : null;
  const labels:Record<string,string>={collectionId:"Coleção",opportunityId:"Oportunidade",name:"Nome",description:"Descrição",cover:"Capa"};
  return <MemberWorkspace member={member} current="integracoes">
    <div className={styles.container}>
      <MemberPageHero area="integracoes" title="Conexões de IA" summary="Conecte sua conta Apogee ao assistente de IA que você usa." />
      {pending && <section className={styles.panel}>
        <h2 data-ap-heading="">{pending.summary}</h2>
        <p>Pedido de <bdi>{pending.app}</bdi>. Confira os dados e confirme apenas se você solicitou esta ação.</p>
        <dl>{Object.entries(pending.args).filter(([key])=>Object.hasOwn(labels,key)).map(([key,value])=>
          <div key={key}><dt>{labels[key]}</dt><dd style={{overflowWrap:"anywhere"}}><bdi>{String(value)||"Em branco"}</bdi></dd></div>)}</dl>
        <p>{pending.name==="set_calendar_opportunity"?"Uma agenda conectada também poderá ser atualizada. ":"Quem tem o link de uma coleção compartilhada poderá ver a mudança. "}O pedido vale por cinco minutos.</p>
        <form action={decideMcpChange}>
          <input type="hidden" name="id" value={params.confirmar}/>
          <button className={styles.linkButton} name="decision" value="cancel" type="submit">Cancelar</button>{" "}
          <button className={styles.linkButton} name="decision" value="apply" type="submit">Confirmar alteração</button>
        </form>
      </section>}
      {((params.confirmar && !pending) || params.resultado==="indisponivel") && <p role="status">Pedido indisponível ou expirado. Confira sua conta antes de tentar novamente.</p>}
      {params.resultado==="aplicado" && <p role="status">Alteração confirmada.</p>}
      {params.resultado==="cancelado" && <p role="status">Pedido cancelado.</p>}
      <McpSetup resource={mcpResource()} />
      {params.desconectado === "1" && <p role="status">Conexão desconectada. Para usar novamente, autorize a Apogee no aplicativo.</p>}
      <h2 data-ap-heading="">Aplicativos autorizados</h2>
      {connections.length ? connections.map(connection => <div className={styles.panel} key={connection.clientId}>
        <h3 data-ap-heading="">{connection.name}</h3>
        <p>Conexão autorizada em {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(connection.authorizedAt))}.</p>
        <form action={disconnectMcp}>
          <input type="hidden" name="clientId" value={connection.clientId} />
          <button className={styles.linkButton} type="submit">Desconectar aplicativo</button>
        </form>
      </div>) : <p>Nenhum aplicativo conectado.</p>}
    </div>
  </MemberWorkspace>;
}

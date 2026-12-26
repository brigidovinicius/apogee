import Link from "next/link";
import { profileInsights } from "@/lib/admin/profile-insights";
import { photoTotals } from "@/lib/admin/profile-photos";
import { WORKSHOP } from "@/lib/eventos/catalogo";
import { PROFILE_INTERESTS, RADAR_PROFILES, RADAR_STAGES, WORK_AREAS } from "@/lib/opportunities/radar-preferences";
import styles from "./perfis.module.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Perfis e atividade"};
const percent = (n:number, total:number) => total ? (n/total).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1}) : "sem base";
const dateTime = (date:Date) => date.toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"});
type Row = {label:string; n:number};

function Counts({title,rows,total}:{title:string;rows:Row[];total:number}) {
  if (!rows.length || !total) return <p>Sem respostas.</p>;
  return <table aria-label={title}>
    <thead><tr><th scope="col">{title}</th><th scope="col">Membros</th><th scope="col">% de {total}</th></tr></thead>
    <tbody>{rows.map(({label,n}) => <tr key={label}><th scope="row">{label}</th>
      <td><span className={styles.bar} aria-hidden><i style={{width:(100*n/total)+"%"}} /></span>{n}</td><td>{percent(n,total)}</td></tr>)}</tbody>
  </table>;
}

export default async function ProfilesPage() {
  const {totals:t, options, activity:a, cutoff, at} = await profileInsights();
  const photos = await photoTotals();
  const choices = (field:string, labels:Record<string,string>) => options
    .filter(row => row.field===field && Object.hasOwn(labels,row.label))
    .map(row => ({label:labels[row.label],n:row.n}));
  const interests = choices("interests",PROFILE_INTERESTS);
  const fields = {profiles:"Perfil atual",interests:"Assuntos de interesse",work:"Área de trabalho",course:"Curso ou área de estudo",stage:"Etapa de formação",employer:"Empresa",job:"Cargo",institution:"Instituição de ensino"};
  const partial = t.members - t.empty - t.basic;
  return <div className={styles.page}>
    <header className={styles.head}><div><h1>Perfis e atividade</h1><p>Consulta de {dateTime(at)} · Brasília</p></div>
      <form method="get"><button data-ap-button="primary" type="submit">Atualizar dados</button></form></header>
    <nav className={styles.tabs} aria-label="Usuários"><Link href="/admin/usuarios">Contas</Link>
      <Link href="/admin/usuarios/perfis" aria-current="page">Perfis e atividade</Link></nav>
    <section className={styles.lead}>
      <div><h2><strong>{t.basic} de {t.members} membros</strong> escolheram um perfil e um interesse</h2>
        <p>{t.members ? percent(t.basic,t.members)+" da base de membros" : "Sem membros"} · Administradores excluídos</p>
        <details><summary data-ap-disclosure="">Conferir com todas as contas</summary><p>Incluindo administradores, {t.all_basic} de {t.accounts} contas preencheram o básico.</p></details>
      </div>
      <dl><div><dt>Sem resposta</dt><dd>{t.empty}</dd></div>{partial>0 && <div><dt>Parcial</dt><dd>{partial}</dd></div>}
        <div><dt>Só o básico</dt><dd>{t.basic-t.extra}</dd></div><div><dt>3 ou 4 campos</dt><dd>{t.extra-t.complete}</dd></div><div><dt>Cinco campos</dt><dd>{t.complete}</dd></div></dl>
    </section>
    <div className={styles.cols}>
      <section><h2>Assuntos de interesse</h2><p>Cada membro pode escolher vários temas. Os percentuais consideram quem respondeu.</p>
        <Counts title="Assunto" rows={interests.slice(0,5)} total={t.interests} />
        {interests.length>5 && <details><summary data-ap-disclosure="">Ver mais assuntos ({interests.length-5})</summary>
          <Counts title="Outros assuntos" rows={interests.slice(5)} total={t.interests}/></details>}
        <details><summary data-ap-disclosure="">Como se descrevem · {t.profiles}</summary><Counts title="Perfil" rows={choices("profiles",RADAR_PROFILES)} total={t.profiles}/></details>
        <details><summary data-ap-disclosure="">Área de trabalho · {t.work}</summary><Counts title="Área" rows={choices("work",WORK_AREAS)} total={t.work}/></details>
        <details><summary data-ap-disclosure="">Etapa de formação · {t.stage}</summary><Counts title="Formação" rows={choices("stage",RADAR_STAGES)} total={t.stage}/></details>
      </section>
      <section><h2>Preenchimento por campo</h2>
        <Counts title="Campo" total={t.members} rows={(Object.keys(fields) as (keyof typeof fields)[]).map(k=>({label:fields[k],n:t[k]}))}/>
        <p>Dos {t.basic} membros com perfil e interesses, {t.extra} também informaram área de trabalho, curso ou etapa de formação. Desses, {t.complete} responderam aos cinco campos. Empresa, cargo e instituição são adicionais.</p>
        <p>{t.photo} com foto de perfil · {t.bio} com biografia</p>
        {cutoff && <details><summary data-ap-disclosure="">Comparar por data de cadastro</summary><p>Exigência a partir de {dateTime(new Date(cutoff))} de Brasília.</p>
          <p>Antes · {t.before_basic} de {t.before} ({percent(t.before_basic,t.before)})</p>
          <p>A partir da exigência · {t.after_basic} de {t.after} ({percent(t.after_basic,t.after)})</p></details>}
      </section>
      <section><h2>Eventos e oportunidades do Radar</h2><p><strong>{a.users} de {t.members} membros</strong> com itens ativos. Cada item conta uma vez por membro, mesmo em mais de uma lista.</p>
        <dl className={styles.list}>{[["Itens por membro, somados",a.pairs],["Favoritos",a.favorites],["Na agenda",a.agenda],["Em coleções",a.collected]].map(([label,n])=><div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
        {!!a.popular.length && <details><summary data-ap-disclosure="">Itens mais guardados</summary>{a.popular.map((r,i)=><p key={i}>{r.title} · {r.n}</p>)}</details>}
      </section>
      <section><h2>Participações</h2><p>{a.confirmed} confirmadas pela organização · {a.declared} declaradas pelo membro</p>
        {a.attendance.length ? <details><summary data-ap-disclosure="">Ver por edição</summary>{a.attendance.map((r,i)=><p key={i}>{r.title} · {r.confirmed} confirmadas e {r.declared} declaradas</p>)}</details> : <p>Sem registros de participação. Salvar um item não confirma presença.</p>}
      </section>
      <section><h2>Fotos salvas por evento</h2><h3>{WORKSHOP.title}</h3>
        {photos ? <><p><strong>{photos.accounts} contas</strong> · {photos.photos} imagens distintas · {photos.saves} salvamentos</p>
          <p>Inclui todas as contas do álbum e os resultados salvos pela busca de fotos. Uma mesma imagem pode estar em várias contas.</p></> :
          <p role="status">Álbum indisponível para consulta.</p>}</section>
      <section><h2>Ficha individual</h2><p>Procure a conta por nome, usuário ou e-mail e selecione “Ver perfil”. Somente administradores verificados com permissão de gestão podem consultar os detalhes. Cada consulta fica registrada.</p>
        <Link data-ap-button="secondary" href="/admin/usuarios">Buscar uma conta</Link></section>
    </div>
  </div>;
}

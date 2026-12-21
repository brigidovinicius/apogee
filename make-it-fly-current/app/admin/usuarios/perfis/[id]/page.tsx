import { journeyEnabled } from "@/lib/members/journey";
import { privateJourney } from "@/lib/admin/member-journey";
import { MemberJourney } from "./journey";
import type { ReactNode } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/access";
import { PROFILES } from "@/lib/admin/profile-access";
import { privateAttendance, privateProfile, privateRadar } from "@/lib/admin/profile-detail";
import { memberPhotos } from "@/lib/admin/profile-photos";
import { AvatarInitials } from "@/components/members/avatar-initials";
import { WORKSHOP } from "@/lib/eventos/catalogo";
import { RADAR_PROFILES, PROFILE_INTERESTS, WORK_AREAS, RADAR_STAGES } from "@/lib/opportunities/radar-preferences";
import { languageLabels } from "@/lib/opportunities/language-labels";
import { verifyCheckin } from "./actions";
import styles from "../perfis.module.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Ficha de membro",referrer:"no-referrer" as const};
const baseSections = {perfil:"Perfil",radar:"Radar",participacoes:"Participações",fotos:"Fotos salvas"};
const filters = {todos:"Todos",favorite:"Favoritos",agenda:"Na agenda",collection:"Em coleções"};
const day = (value?:string|null) => value?.slice(0,10).split("-").reverse().join("/");
const labels = (keys:string[]|undefined, options:Record<string,string>) => Array.isArray(keys)
  ? keys.filter(key=>Object.hasOwn(options,key)).map(key=>options[key]).join(", ") : "";

function Fields({title,values}:{title:string;values:Record<string,string|null|undefined>}) {
  return <section><h2>{title}</h2><dl className={styles.list}>{Object.entries(values).map(([name,value])=>
    <div key={name}><dt>{name}</dt><dd>{value || "Não informado"}</dd></div>)}</dl></section>;
}

export default async function AccountPage({params,searchParams}:{
  params:Promise<{id:string}>;searchParams:Promise<{aba?:string;filtro?:string}>;
}) {
  const {id} = await params;
  const {aba,filtro} = await searchParams;
  const admin = await requireAdmin(PROFILES);
  const path = PROFILES+"/"+encodeURIComponent(id);
  const sections = journeyEnabled() ? {...baseSections, jornada:"Jornada"} : baseSections;
  const tab = typeof aba==="string" && Object.hasOwn(sections,aba) ? aba : "perfil";
  let account;
  let body:ReactNode = null;
  if (tab==="jornada") {
    const data = await privateJourney(id);
    account=data.account;
    if (data.rows) body=<MemberJourney rows={data.rows}/>;
    if (data.unavailable) body=<p role="status">Não foi possível carregar a jornada. Tente novamente.</p>;
  } else if (tab==="radar") {
    const data = await privateRadar(id);
    account=data.account;
    if (data.items) {
      const items = data.items;
      const filter = typeof filtro==="string" && Object.hasOwn(filters,filtro) ? filtro as keyof typeof filters : "todos";
      const visible = items.filter(r=>filter==="todos" || r[filter]);
      body=<section><h2>Eventos e oportunidades</h2>
        <nav className={styles.tabs} aria-label="Filtrar por ação">
          {(Object.keys(filters) as (keyof typeof filters)[]).map(k=><a key={k} href={path+"?aba=radar&filtro="+k}
            aria-current={filter===k ? "page":undefined}>{filters[k]} · {items.filter(r=>k==="todos"||r[k]).length}</a>)}
        </nav>
        {!visible.length && <p role="status">{items.length ? "Nenhum item nesta seleção." :
          "Este perfil ainda não tem favoritos, itens na agenda ou oportunidades em coleções ativas."}</p>}
        {visible.map(item=><article key={item.id} className={styles.item}><div><h3>{item.title}</h3>
          <p>{[item.kind,item.org,item.date && "Realização em "+day(item.date),item.deadline && "Inscrições até "+day(item.deadline)].filter(Boolean).join(" · ")}</p>
        </div><p>{[item.favorite&&"Favorito",item.agenda&&"Na agenda",item.collection&&"Em coleção"].filter(Boolean).join(" · ")}</p></article>)}
      </section>;
    }
  } else if (tab==="participacoes") {
    const data = await privateAttendance(id);
    account=data.account;
    if (data.records) body=<section><h2>Participações</h2>
      <p>Apenas a organização pode confirmar uma participação após verificar a lista de presença.</p>
      {!data.records.length && <p>Sem participações informadas.</p>}
      {data.records.map(r=><article key={r.id} className={styles.item}>
        <div><h3>{r.title}</h3><p>{r.date ? day(r.date)+" · ":""}{r.confirmed ? "Presença confirmada pela organização" : "Declarada pelo membro"}</p></div>
        {admin.id!==id && <form action={verifyCheckin.bind(null,id,r.id,!r.confirmed)}>
          <label><input type="checkbox" name="reviewed" value="yes" required/> Conferi a lista da organização</label>
          <button data-ap-button="secondary" type="submit">{r.confirmed ? "Retirar confirmação":"Confirmar presença"}</button></form>}
      </article>)}</section>;
  } else if (tab==="fotos") {
    const data = await memberPhotos(id);
    account=data.account;
    if (data.state==="unavailable") body=<p role="status">Álbum indisponível no momento. Tente novamente.</p>;
    if (data.state==="ready") body=<section><h2>{WORKSHOP.title}</h2>
      <p>{data.items.length ? (data.items.length === 1 ? "1 foto salva" : data.items.length+" fotos salvas") +
        " · Selecione uma imagem para ampliar." : "Nenhuma foto salva neste evento."}</p>
      <ul className={styles.gallery}>{data.items.map((p,i)=>{
        const url = path+"/fotos/"+p.id;
        return <li key={i}><a href={url+"?ampliar=1"} target="_blank" rel="noreferrer">
          <Image src={url} alt={"Ampliar foto "+(i+1)} width={360} height={270} unoptimized /></a>
          Foto {i+1} · {new Date(p.saved*1000).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</li>;
      })}</ul></section>;
  } else {
    const data = await privateProfile(id);
    account=data.account;
    const s=data.settings;
    if (s) body=<div className={styles.cols}>
      <Fields title="Interesses e perfil" values={{"Como se descreve":labels(s.profiles,RADAR_PROFILES),
        "Interesses":labels(s.interests,PROFILE_INTERESTS),"Idiomas":languageLabels(s.languages).join(", "),"Biografia":account?.bio}}/>
      <Fields title="Trabalho e estudos" values={{"Empresa":s.employer,"Cargo":s.jobTitle,
        "Área de trabalho":s.workArea==="other" && s.workAreaOther ? s.workAreaOther : labels([s.workArea||""],WORK_AREAS),
        "Instituição":s.institution,"Curso":s.course,"Etapa":labels([s.stage||""],RADAR_STAGES)}}/>
    </div>;
  }
  if (!account) notFound();
  return <div className={styles.page}><header className={styles.head}>
    <AvatarInitials name={account.name} userId={id} image={account.image} size="large"/>
    <div><h1>{account.name}</h1><p>{account.username && "@"+account.username+" · "}{account.email}</p>
      <p>{account.role==="admin" ? "Administrador" : "Membro"} desde {day(account.created)}</p></div>
    <a href="/admin/usuarios">Contas</a><a href={PROFILES}>Visão geral</a></header>
    <nav aria-label="Ficha individual" className={styles.tabs}>{Object.entries(sections).map(([key,label])=>
      <a key={key} href={path+"?aba="+key} aria-current={tab===key ? "page":undefined}>{label}</a>)}</nav>
    {body ?? <p role="status">{account.blocked ? "Esta conta está bloqueada." :
      "Esta seção está disponível para administradores com e-mail verificado e permissão de gestão."}</p>}
    {account.allowed && <p>Consulta administrativa registrada. Use essas informações apenas na gestão e melhoria da Apogee.</p>}
  </div>;
}

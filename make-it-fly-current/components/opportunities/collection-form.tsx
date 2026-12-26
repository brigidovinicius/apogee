'use client';
import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import { COLLECTION_COVERS,type CalendarCollection } from '@/lib/opportunities/collection-types';
import { saveCollectionAction,type CollectionActionState } from '@/app/membros/colecoes/actions';
import styles from './collections.module.css';
export function CollectionForm({collection}:{collection?:CalendarCollection}) {
 const [state,action,pending]=useActionState(saveCollectionAction,{});
 return <form action={action} className={styles.form}>
   {collection&&<input type="hidden" name="id" value={collection.id}/>}
   <label>Nome da coleção<input name="name" required maxLength={80} defaultValue={collection?.name} placeholder="Tecnologia em Florianópolis"/></label>
   <label>Descrição <span>(opcional)</span><textarea name="description" maxLength={500} rows={3} defaultValue={collection?.description}/></label>
   <fieldset><legend>Capa</legend><div className={styles.coverChoices}>{Object.entries(COLLECTION_COVERS).map(([id,name])=><label className={styles.coverChoice} key={id}><input type="radio" name="cover" value={id} defaultChecked={id===(collection?.cover??'aurora')}/><span className={styles[id]}>{name}</span></label>)}</div></fieldset>
   <p className={styles.hint}>Os eventos são escolhidos por você. A coleção começa privada.</p>
   <button data-ap-button="primary" type="submit" disabled={pending} aria-busy={pending}>{pending?'Salvando…':collection?'Salvar alterações':'Criar coleção privada'}</button>
   {state.error&&<p role="alert">{state.error}</p>}{state.success&&<p role="status">{state.success}</p>}
 </form>;
}
const searchAnchor = "adicionar-eventos";

export function CollectionSearch({ path, search, empty }: { path: string; search: string; empty: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const destination = path + "#" + searchAnchor;
  useEffect(() => {
    // The section can stream in after native fragment navigation has already run.
    const target = heading.current;
    if (!target || window.location.hash !== "#" + searchAnchor) return;
    if (document.activeElement !== document.body && document.activeElement !== target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: "instant" });
  }, [path, search]);

  return <>
    <h2 data-ap-heading="" ref={heading} id={searchAnchor} className={styles.searchHeading} tabIndex={-1}>
      Adicionar eventos
    </h2>
    <form action={destination} method="get" className={styles.toolbar}>
      <label>Buscar no catálogo<input key={search} type="search" name="busca" maxLength={100} defaultValue={search} /></label>
      <button data-ap-button="secondary" type="submit">Buscar eventos</button>
    </form>
    {empty && <div>
      <p role="status">{search ? "Nenhum evento disponível para adicionar nesta busca." : "Nenhum outro evento disponível para adicionar."}</p>
      {search && <a data-ap-button="secondary" href={destination}>Limpar busca</a>}
    </div>}
  </>;
}

export function CollectionMutationForm({ action, children, label, itemTitle, primary = false }: {
  action: (state: CollectionActionState, form: FormData) => Promise<CollectionActionState>;
  children: ReactNode;
  label: string;
  itemTitle?: string;
  primary?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const text = pending ? "Aguarde…" : label;
  return <form action={formAction} className={styles.mutation}>
    {children}
    <button data-ap-button={primary ? "primary" : "secondary"} type="submit"
      disabled={pending} aria-busy={pending} aria-label={itemTitle ? text + " · " + itemTitle : undefined}>{text}</button>
    {state.error && <p role="alert">{state.error}</p>}
    {state.success && <p role="status">{state.success}</p>}
  </form>;
}

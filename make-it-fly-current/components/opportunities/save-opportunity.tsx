'use client';
import Link from 'next/link';
import { trackBehavior } from '@/components/analytics/behavior-client';
import { createContext, useActionState, useContext, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { saveOpportunityFromCard } from '@/app/membros/meu-calendario/actions';
import type { CalendarSaveState } from '@/lib/opportunities/calendar-save-types';
import styles from './save-opportunity.module.css';
import {AddToCollection} from './add-to-collection';
import { calendarSavePath } from '@/lib/opportunities/calendar-navigation';
import {googleCalendarReturnPath} from '@/lib/opportunities/google-calendar-navigation';

type SaveContext = {state:CalendarSaveState;returnTo:string;saved:Set<string>;update:(id:string,value:boolean)=>void};
const Context=createContext<SaveContext|null>(null);
export function CalendarSaveProvider({state,returnTo,children}:{state:CalendarSaveState;returnTo:string;children:ReactNode}) {
  const [saved,setSaved]=useState(()=>new Set(state.kind==='ready'?state.savedIds:[]));
  return <Context.Provider value={{state,returnTo,saved,update:(id,value)=>setSaved(previous=>{const next=new Set(previous);if(value)next.add(id);else next.delete(id);return next;})}}>{children}</Context.Provider>;
}
export function SaveOpportunityButton({id,title}:{id:string;title:string}) {
  const context=useContext(Context);
  if(!context||context.state.kind==='disabled')return null;
  if(context.state.kind==='unavailable')return <span className={styles.message}>Agenda temporariamente indisponível.</span>;
  if (context.state.kind === 'redirect') {
    const gate = context.state.href.split('?')[0];
    const next = calendarSavePath(id, context.returnTo);
    const label = gate === '/membros/entrar' ? 'Entrar para salvar' : gate === '/membros/radar/acesso' ? 'Ver acesso à agenda' : 'Continuar para salvar';
    return <Link data-behavior-action="save" className={styles.button} data-ap-button={context.returnTo.startsWith("/membros/") ? "secondary" : undefined} href={gate + '?next=' + encodeURIComponent(next)} prefetch={false} aria-label={label + ' · ' + title}>{label}</Link>;
  }
  return <ReadySaveButton context={context} id={id} title={title}/>;
}
function ReadySaveButton({context,id,title}:{context:SaveContext;id:string;title:string}) {
  const router=useRouter();
  const inMembers=context.returnTo.startsWith("/membros/");
  const saved=context?.saved.has(id)??false;
  const [message,action,pending]=useActionState(async()=>{
    let result;
    try {result=await saveOpportunityFromCard(id,!saved,context.returnTo);}catch{return 'Não foi possível salvar. Confira sua conexão e tente novamente.';}
    if(result.ok){
      context.update(id, result.saved);
      if (!saved && result.saved) trackBehavior("action", "save_confirmed");
      return result.saved?'Salvo na sua agenda.':'Removido da sua agenda.';
    }
    if('redirect' in result){router.push(result.redirect);return '';}
    return result.error;
  },'');
  return <div><form action={action} data-behavior-action={saved?"remove_saved":"save"} className={styles.form}>
    <button className={styles.button} data-ap-button={inMembers ? "secondary" : undefined} type="submit" disabled={pending} aria-pressed={saved} aria-label={(saved?'Remover ':'Salvar ')+title+(saved?' da minha agenda':' na minha agenda')}>{pending?'Salvando…':saved?'Salvo · remover':'Salvar na minha agenda'}</button>
    {message&&<span role="status" className={styles.message}>{message}</span>}
    {saved&&<span className={styles.message} data-ap-prose=""><Link href="/membros/meu-calendario">Ver minha agenda</Link>{' · '}<Link href={googleCalendarReturnPath(context.returnTo)}>Configurar Google Agenda</Link></span>}
  </form>{context.state.kind==='ready'&&context.state.collections&&<AddToCollection id={id} collections={context.state.collections} inMembers={inMembers}/>}</div>;
}

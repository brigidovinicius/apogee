import { MemberPageHero } from "@/components/members/member-page-hero";
import Link from 'next/link';
import {MemberWorkspace} from '@/components/members/member-workspace';
import {calendarPagePreview} from '@/components/members/member-page-access';
import {CollectionForm,CollectionMutationForm} from '@/components/opportunities/collection-form';
import {requireCollectionMember,listOwnedCollections,collectionFollowingEnabled} from '@/lib/opportunities/collections';
import {archiveCollectionAction} from './actions';
import styles from '@/components/opportunities/collections.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Minhas coleções | Apogee',robots:{index:false,follow:false}};
export default async function CollectionsPage() {
 const preview=await calendarPagePreview('colecoes','/membros/colecoes');
 if(preview)return preview;
 const member=await requireCollectionMember();
 const collections=await listOwnedCollections(member.id),archived=await listOwnedCollections(member.id,true);
 return <MemberWorkspace member={member} current="colecoes"><div className={styles.page}><MemberPageHero area="colecoes" title="Minhas coleções" summary="Organize oportunidades por assunto ou projeto."><Link href="/membros/meu-calendario" data-ap-button="secondary">Minha agenda</Link></MemberPageHero><p>Adicionar eventos à coleção não altera sua agenda pessoal nem o Google Agenda.</p>
 {collectionFollowingEnabled()&&<p><Link data-ap-button="secondary" href="/membros/colecoes/acompanhadas">Coleções acompanhadas e resumos</Link></p>}
 <div className={styles.grid}>{collections.map(c=><article key={c.id} className={styles.card}><div className={styles.cover+' '+styles[c.cover]}/><div className={styles.cardContent}><h2 data-ap-heading="">{c.name}</h2><p>{c.description}</p><span className={styles.badge}>{c.visibility==='private'?'Privada':'Compartilhada por link'}</span><p>{c.itemCount} {c.itemCount===1?'oportunidade':'oportunidades'}</p><Link data-ap-button="secondary" href={'/membros/colecoes/'+c.id} aria-label={`Abrir coleção ${c.name}`}>Abrir coleção</Link></div></article>)}</div>
 {!collections.length&&<p>Você ainda não criou uma coleção.</p>}<h2 data-ap-heading="">Criar coleção</h2><CollectionForm/>
 {!!archived.length&&<details className={styles.details}><summary data-ap-disclosure="">Coleções arquivadas ({archived.length})</summary><ul className={styles.list}>{archived.map(c=><li key={c.id} className={styles.item}><span>{c.name}</span><CollectionMutationForm action={archiveCollectionAction} label="Restaurar como privada"><input type="hidden" name="id" value={c.id}/><input type="hidden" name="archived" value="false"/></CollectionMutationForm></li>)}</ul></details>}
 </div></MemberWorkspace>;
}

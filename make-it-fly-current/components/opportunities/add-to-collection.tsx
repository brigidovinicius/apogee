'use client';
import {CollectionMutationForm} from './collection-form';
import {collectionItemAction} from '@/app/membros/colecoes/actions';
import Link from 'next/link';
import styles from './collections.module.css';
export function AddToCollection({id,title,collections}:{id:string;title:string;collections:{id:string;name:string}[]}) {
 return <details className={styles.addControl}><summary data-ap-button="secondary" aria-label={"Adicionar à coleção · " + title}>Adicionar à coleção</summary>{collections.length?<CollectionMutationForm action={collectionItemAction} label="Adicionar" itemTitle={title}>
 <input type="hidden" name="opportunityId" value={id}/><label>Coleção<select name="collectionId" aria-label={"Coleção · " + title} required>{collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 </CollectionMutationForm>:<p><Link data-ap-button="secondary" href="/membros/colecoes">Criar minha primeira coleção</Link></p>}</details>;
}

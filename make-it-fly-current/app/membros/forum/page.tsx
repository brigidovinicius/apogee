import { MemberPageHero } from "@/components/members/member-page-hero";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime, plural } from "@/components/members/format";
import { MemberWorkspace } from "@/components/members/member-workspace";
import styles from "@/components/members/members.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { listCategories } from "@/lib/members/forum";
import { interfaceText } from "@/lib/presentation-text.mjs";

export const metadata: Metadata = { title: "Fórum da comunidade" };

export default async function ForumPage() {
  const member = await requireSignedInMember("/membros/forum");
  const categories = await listCategories();

  return <MemberWorkspace member={member} current="forum">
    <div className={styles.container}>
      <MemberPageHero area="forum" title="Conversas da comunidade" summary="Mostre seu projeto, faça perguntas e troque experiências." />
      {categories.length === 0 ? <p className={styles.empty}>Nenhuma categoria criada ainda.</p> : <ul className={styles.list}>
        {categories.map(category => <li className={styles.listItem} key={category.id}>
          <div>
            <h2><Link href={`/membros/forum/${category.slug}`}>{interfaceText(category.name)}</Link></h2>
            {category.description && <p>{interfaceText(category.description)}</p>}
            {category.lastPostAt && <p className={styles.meta}>Última atividade em {formatDateTime(category.lastPostAt)}</p>}
          </div>
          <div className={styles.stats}>
            <span>{plural(category.topics, "tópico", "tópicos")}</span>
            <span>{plural(category.replies, "resposta", "respostas")}</span>
          </div>
        </li>)}
      </ul>}
    </div>
  </MemberWorkspace>;
}

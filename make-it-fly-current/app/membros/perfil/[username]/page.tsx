import { interfaceText } from "@/lib/presentation-text.mjs";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvatarInitials } from "@/components/members/avatar-initials";
import { formatDateTime, formatMonthYear, plural } from "@/components/members/format";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { verificationPagePreview } from "@/components/members/member-page-access";
import styles from "@/components/members/members.module.css";
import { requireMember } from "@/lib/members/dal";
import { getProfile } from "@/lib/members/forum";
import { topicParam, usernameSchema } from "@/lib/members/validation";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${decodeURIComponent(username)}` };
}

export default async function ProfilePage({ params }: Props) {
  const { username } = await params;
  const preview = await verificationPagePreview("perfil", "Perfil da comunidade", `/membros/perfil/${username}`);
  if (preview) return preview;
  const member = await requireMember(`/membros/perfil/${username}`);
  const handle = usernameSchema.safeParse(decodeURIComponent(username));
  const profile = handle.success ? await getProfile(handle.data) : null;
  if (!profile) notFound();

  const isOwn = profile.id === member.id;

  return (
    <MemberWorkspace member={member} current={isOwn ? "perfil" : undefined}><div className={styles.container}>

      <header className={styles.pageHead}>
        <div className={styles.profileHead}>
          <AvatarInitials name={profile.name} userId={profile.id} image={profile.image} size="large" />
          <div>
            <h1 className={styles.title}>{interfaceText(profile.name)}</h1>
            <p className={styles.eyebrow} style={{ margin: "0.6rem 0 0" }}>
              @{profile.username} · membro desde {formatMonthYear(profile.createdAt)}
            </p>
          </div>
        </div>
        {isOwn ? (
          <Link className={styles.primaryLight} href="/membros/perfil/editar">
            Editar perfil
          </Link>
        ) : null}
      </header>
      {profile.interests.length > 0 && (
        <ul className={styles.interests} aria-label="Interesses">
          {profile.interests.map((tag) => <li key={tag}>{tag}</li>)}
        </ul>
      )}
      {profile.bio ? <p className={styles.bio}>{interfaceText(profile.bio)}</p> : null}

      <section className={styles.section} aria-labelledby="topicos">
        <h2 className={styles.sectionTitle} id="topicos">
          {plural(profile.topicCount, "tópico", "tópicos")}
        </h2>
        {profile.topics.length === 0 ? (
          <p className={styles.empty}>Nenhum tópico ainda</p>
        ) : (
          <ul className={styles.list}>
            {profile.topics.map((topic) => (
              <li className={styles.listItem} key={topic.id}>
                <div>
                  <h3>
                    <Link href={`/membros/forum/${topic.categorySlug}/${topicParam(topic.id, topic.slug)}`}>
                      {interfaceText(topic.title)}
                    </Link>
                  </h3>
                  <p className={styles.meta}>{formatDateTime(topic.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="respostas">
        <h2 className={styles.sectionTitle} id="respostas">
          {plural(profile.replyCount, "resposta", "respostas")}
        </h2>
        {profile.replies.length === 0 ? (
          <p className={styles.empty}>Nenhuma resposta ainda</p>
        ) : (
          <ul className={styles.list}>
            {profile.replies.map((reply) => (
              <li className={styles.listItem} key={reply.id}>
                <div>
                  <h3>
                    <Link href={`/membros/forum/${reply.categorySlug}/${topicParam(reply.topicId, reply.topicSlug)}`}>
                      {interfaceText(reply.topicTitle)}
                    </Link>
                  </h3>
                  <p>{interfaceText(reply.body.length > 180 ? `${reply.body.slice(0, 180)}…` : reply.body)}</p>
                  <p className={styles.meta}>{formatDateTime(reply.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div></MemberWorkspace>
  );
}

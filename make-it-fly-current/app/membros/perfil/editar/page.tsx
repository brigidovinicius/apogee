import { MemberPageHero } from "@/components/members/member-page-hero";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberWorkspace } from "@/components/members/member-workspace";
import styles from "@/components/members/members.module.css";
import { ProfileForm } from "@/components/members/profile-form";
import { requireMember } from "@/lib/members/dal";
import { getOwnProfile } from "@/lib/members/forum";
import { PROFILE_PREFERENCES } from "@/lib/opportunities/radar-preferences";

export const metadata: Metadata = { title: "Editar perfil" };

export default async function EditProfilePage() {
  const member = await requireMember("/membros/perfil/editar");
  const profile = await getOwnProfile(member.id);
  if (!profile) redirect("/membros/entrar");

  return (
    <MemberWorkspace member={member} current="perfil" showProfilePrompt={false}><div className={styles.container}>

      <ol className={styles.breadcrumbs}>
        <li>
          <Link href={`/membros/perfil/${member.username}`}>Meu perfil</Link>
        </li>
        <li aria-current="page">Editar</li>
      </ol>
      <MemberPageHero area="perfil" title="Editar perfil">
        <Link href={PROFILE_PREFERENCES} data-ap-button="secondary">Perfil e interesses</Link>
      </MemberPageHero>
      <div className={styles.panel} style={{ marginTop: "2rem", maxWidth: "40rem" }}>
        <ProfileForm name={profile.name} userId={member.id} bio={profile.bio ?? ""} image={profile.image} />
      </div>
    </div></MemberWorkspace>
  );
}

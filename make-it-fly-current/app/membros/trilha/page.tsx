import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MemberFeaturePreview } from "@/components/members/member-feature-preview";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { AreaIcon } from "@/components/site/area-icon";
import { redirect } from "next/navigation";
import { standaloneTeamBuyer } from "@/lib/deliverables/team-buyer";
import { educationTracks, implementationChapterHref } from "@/lib/deliverables/education-tracks";
import { deliverableMember } from "@/lib/deliverables/store";
import { LegacyTrackLink } from "./legacy-track-link";
import styles from "./tracks.module.css";

export const metadata: Metadata = {
  title: "Educação",
  robots: { index: false, follow: false },
};

export default async function EducationPage() {
  if (await standaloneTeamBuyer("/membros/trilha")) redirect(implementationChapterHref(2));
  const { member, access } = await deliverableMember("/membros/trilha");
  return <>
    <LegacyTrackLink />
    {access.allowed ? (
      <MemberWorkspace member={member} current="trilha">
        <div className={styles.directory}>
          <h1 data-ap-title="">Educação</h1>
          <p>Escolha uma trilha para estudar os fundamentos ou colocar seu projeto em prática.</p>
          <nav aria-label="Trilhas de educação">
            {Object.values(educationTracks).map(track => (
              <Link key={track.href} href={track.href} prefetch={false} className={styles.choice}>
                <span className={styles.illustration}><AreaIcon area={track.artwork} /></span>
                <div>
                  <h2>{track.name}</h2>
                  <p>{track.text}</p>
                </div>
                <span data-ap-button="secondary">Abrir trilha <ArrowRight size={18} aria-hidden="true" /></span>
              </Link>
            ))}
          </nav>
        </div>
      </MemberWorkspace>
    ) : (
      <MemberFeaturePreview member={member} kind="trilha" title="Educação" next="/membros/trilha" reason="annual" />
    )}
  </>;
}

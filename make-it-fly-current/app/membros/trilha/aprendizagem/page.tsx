import type { Metadata } from "next";
import Link from "next/link";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { LockedMemberArea } from "@/components/members/locked-member-area";
import { educationTracks } from "@/lib/deliverables/education-tracks";
import { deliverableMember } from "@/lib/deliverables/store";
import { TrackHeader } from "../track-header";
import styles from "../tracks.module.css";

const track = educationTracks.aprendizagem;

export const metadata: Metadata = {
  title: track.name,
  robots: { index: false, follow: false },
};

export default async function LearningPage() {
  const { member, access } = await deliverableMember(track.href);
  return (
    <MemberWorkspace member={member} current="aprendizagem">
      <TrackHeader track="aprendizagem" />
      {access.allowed ? (
        <section className={styles.empty}>
          <h2>Fundamentos de IA</h2>
          <p>Dê à IA uma tarefa, explique o contexto e mostre um exemplo da resposta que você espera.</p>
          <p className={styles.availability}>Ainda não há aulas publicadas nesta trilha.</p>
          <Link href="/membros" data-ap-button="secondary">Voltar à comunidade</Link>
        </section>
      ) : <LockedMemberArea kind="trilha" next={track.href} />}
    </MemberWorkspace>
  );
}

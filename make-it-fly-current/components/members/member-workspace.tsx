import { Suspense, type ReactNode } from "react";
import { MemberBar, type MemberBarProps } from "@/components/members/member-bar";
import { getRadarPreference } from "@/lib/opportunities/radar-preference-store";
import { missingRadarProfileFields } from "@/lib/opportunities/radar-preferences";
import { RadarProfileDialog } from "./radar-profile-dialog";
import styles from "./member-workspace.module.css";

async function RadarProfileInvitation({ memberId, sessionKey }: { memberId: string; sessionKey: string }) {
  const preference = await getRadarPreference(memberId).catch(() => null);
  if (preference === null) return null;
  const missing = missingRadarProfileFields(preference?.settings);
  return missing ? <RadarProfileDialog key={sessionKey} sessionKey={sessionKey} missing={missing} /> : null;
}

export function MemberWorkspace({ member, current, children, showRadarPrompt = true }: Omit<MemberBarProps, "member"> & {
  member: MemberBarProps["member"] | null; children: ReactNode; showRadarPrompt?: boolean;
}) {
  if (!member) return children;
  return <div className={styles.workspace}>
    <MemberBar member={member} current={current} />
    <div className={styles.content} id="conteudo-membro" data-ap-member-area="" data-ap-art={current ?? "home"} tabIndex={-1}>{children}</div>
    {showRadarPrompt && !member.radarProfileRequired && <Suspense fallback={null}>
      <RadarProfileInvitation memberId={member.id} sessionKey={member.radarPromptSession} />
    </Suspense>}
  </div>;
}

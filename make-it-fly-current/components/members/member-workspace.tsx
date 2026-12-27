import { Suspense, type ReactNode } from "react";
import { MemberBar, type MemberBarProps } from "@/components/members/member-bar";
import { getRadarPreference } from "@/lib/opportunities/radar-preference-store";
import { missingRadarProfileFields } from "@/lib/opportunities/radar-preferences";
import { ProfileCompletionPrompt } from "./profile-completion-dialog";
import styles from "./member-workspace.module.css";

async function ProfileInvitation({ member }: Pick<MemberBarProps, "member">) {
  const preference = await getRadarPreference(member.id).catch(() => null);
  const radarMissing = preference === null ? null : missingRadarProfileFields(preference?.settings);
  return radarMissing || member.profileBioMissing
    ? <ProfileCompletionPrompt sessionKey={member.radarPromptSession} radarMissing={radarMissing} bioMissing={member.profileBioMissing} />
    : null;
}

export function MemberWorkspace({ member, current, accountPage, children, showProfilePrompt = true }: Omit<MemberBarProps, "member"> & {
  member: MemberBarProps["member"] | null; children: ReactNode; showProfilePrompt?: boolean;
}) {
  if (!member) return children;
  return <div className={styles.workspace}>
    <MemberBar member={member} current={current} accountPage={accountPage} />
    <div className={styles.content} id="conteudo-membro" data-ap-member-area="" data-ap-art={current ?? "home"} tabIndex={-1}>
      {children}
      {current === "home" && showProfilePrompt && !member.radarProfileRequired && <Suspense fallback={null}>
        <ProfileInvitation key={member.radarPromptSession} member={member} />
      </Suspense>}
    </div>
  </div>;
}

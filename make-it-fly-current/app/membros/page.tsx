import { MemberOfferOverview } from "@/components/community/member-offer-overview";
import { communityAccess } from "@/lib/billing/community-store";
import { radarAccess } from "@/lib/billing/store";
import { interfaceText } from "@/lib/presentation-text.mjs";
import type { Metadata } from "next";
import { MemberWorkspace } from "@/components/members/member-workspace";
import styles from "@/components/members/members.module.css";
import { requireSignedInMember } from "@/lib/members/dal";
import { memberResourceAvailability } from "@/lib/members/resource-availability";

export const metadata: Metadata = { title: "Sua comunidade | Apogee" };

export default async function MemberHomePage() {
  const member = await requireSignedInMember("/membros");
  const access = await radarAccess(member.id, process.env.STRIPE_MODE !== "test").catch(() => null);

  const annual = await communityAccess(member.id, process.env.STRIPE_MODE !== "test").catch(() => null);
  const resources = await memberResourceAvailability(member.id, member.role);

  return (
    <MemberWorkspace member={member} current="home"><div className={styles.container}>

      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>Minha comunidade</h1>

        </div>
      </header>

      <MemberOfferOverview name={interfaceText(member.name).split(" ")[0]} radarFullAccess={access?.active ?? null} annual={annual?.active ?? false} resources={resources} />
    </div></MemberWorkspace>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { getSpacesheepGuideSnapshot } from "@/lib/deliverables/spacesheep-guide-sync";
import { EmbeddedGuide } from "./embedded-guide";
import { spacesheepDocument } from "./spacesheep-document";
import styles from "./guide.module.css";

export async function FirstDeployMaterial({ backHref, children }: { backHref: string; children: ReactNode }) {
  const snapshot = await getSpacesheepGuideSnapshot();
  return <div className={styles.guide}>
    <Link className={styles.back} href={backHref}>Voltar à atividade</Link>
    <div className={styles.frame} data-ap-card="" data-guide-version={snapshot?.version}>
      <EmbeddedGuide title={FIRST_DEPLOY_GUIDE.title} html={spacesheepDocument(snapshot?.editorial, snapshot?.layout)}
        sectionIds={snapshot?.layout?.sections.map(({ id }) => id)} />
    </div>
    <footer className={styles.footer} data-ap-section="tonal" aria-label="Conclusão da atividade">
      {children}
    </footer>
  </div>;
}

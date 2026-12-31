import { withActionModel } from "@/lib/action-model";
import type { ReactNode } from "react";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { getSpacesheepGuideSnapshot } from "@/lib/deliverables/spacesheep-guide-sync";
import { EmbeddedGuide } from "./embedded-guide";
import { spacesheepDocument } from "./spacesheep-document";
import styles from "./guide.module.css";

export async function FirstDeployMaterial({ backHref, children, showCompletionLink = false }: { backHref: string; children: ReactNode; showCompletionLink?: boolean }) {
  const snapshot = await getSpacesheepGuideSnapshot();
  return <div className={styles.guide}>
    <h1 className="sr-only">{FIRST_DEPLOY_GUIDE.title}</h1>
    <div className={styles.guideNavigation}>
      <a data-ap-button="secondary" className={styles.back} href={backHref}>{showCompletionLink ? "Voltar ao capítulo 1" : "Voltar à atividade"}</a>
      {showCompletionLink && <a data-ap-button="secondary" className={styles.back} href="#conclusao-da-atividade">Conclusão da atividade</a>}
    </div>
    <div className={styles.frame} data-ap-card="" data-guide-version={snapshot?.version}>
      <EmbeddedGuide title={FIRST_DEPLOY_GUIDE.title} html={await withActionModel(spacesheepDocument(snapshot?.editorial, snapshot?.layout))}
        sectionIds={snapshot?.layout?.sections.map(({ id }) => id)} />
    </div>
    <footer id={showCompletionLink ? "conclusao-da-atividade" : undefined} tabIndex={showCompletionLink ? -1 : undefined}
      className={styles.footer} data-ap-section="tonal" aria-label="Conclusão da atividade">
      {children}
    </footer>
  </div>;
}

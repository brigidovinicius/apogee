import Link from "next/link";
import type { ReactNode } from "react";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { EmbeddedGuide } from "./embedded-guide";
import { spacesheepDocument } from "./spacesheep-document";
import styles from "./guide.module.css";

export function FirstDeployMaterial({ backHref, children }: { backHref: string; children: ReactNode }) {
  return <div className={styles.guide}>
    <Link className={styles.back} href={backHref}>Voltar à atividade</Link>
    <div className={styles.frame} data-ap-card="">
      <EmbeddedGuide title={FIRST_DEPLOY_GUIDE.title} html={spacesheepDocument} />
    </div>
    <footer className={styles.footer} data-ap-section="tonal" aria-label="Conclusão da atividade">
      {children}
    </footer>
  </div>;
}

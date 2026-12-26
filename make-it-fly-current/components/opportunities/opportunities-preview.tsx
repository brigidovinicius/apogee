import { actionLabels } from "@/lib/action-labels";
import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import type { OpportunityPreview } from "@/lib/opportunities/types";
import { PublicOpportunitiesPreview } from "./public-opportunities-preview";
import styles from "./opportunities.module.css";

type OpportunitiesPreviewProps = {
  opportunities: readonly OpportunityPreview[];
};

const memberNext = encodeURIComponent("/membros/oportunidades");

export function OpportunitiesPreview({ opportunities }: OpportunitiesPreviewProps) {
  return (
    <section className={styles.board} aria-labelledby="mural-title">
      <div className={styles.boardHeading}>
        <div>
          <p className={styles.kicker}>Prévia pública</p>
          <h2 data-ap-title="" id="mural-title">Veja o que está no radar.</h2>
        </div>
        <p className={styles.count}>Detalhes disponíveis na área de membros</p>
      </div>

      <div className={styles.previewCta}>
        <div>
          <LockKeyhole size={18} aria-hidden />
          <p>Cadastre-se para ver critérios, apoio, prazos e links oficiais de cada oportunidade.</p>
        </div>
        <div className={styles.previewActions}>
          <Link data-ap-button="primary" className={styles.previewPrimary} href={`/comunidade?next=${memberNext}#planos`}>{actionLabels.plans}</Link>
          <Link data-ap-button="secondary" className={styles.previewLogin} href={`/membros/entrar?next=${memberNext}`}>
            Entrar
          </Link>
        </div>
      </div>

      <PublicOpportunitiesPreview opportunities={opportunities} memberNext={memberNext} />
    </section>
  );
}

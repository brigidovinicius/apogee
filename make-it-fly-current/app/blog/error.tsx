"use client";

import { actionLabels } from "@/lib/action-labels";
import { ActionLink, ActionButton } from "@/components/ui/actions";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { StatePanel } from "@/components/ui/state-panel";
import styles from "./blog.module.css";

export default function BlogError({ reset }: { reset: () => void }) {
  return <div className={styles.page}>
    <SiteHeader current="blog" />
    <main id="experiencia" tabIndex={-1} className={styles.main} style={{ paddingBlock: "4rem" }}>
      <div role="alert">
        <StatePanel eyebrow="Blog Apogee" title="Não foi possível carregar as publicações." description="Tente novamente em instantes."
          actions={<><ActionButton variant="primary" type="button" onClick={reset}>{actionLabels.retry}</ActionButton><ActionLink variant="secondary" href="/">{actionLabels.home}</ActionLink></>} />
      </div>
    </main>
    <SiteFooter />
  </div>;
}

import { actionLabels } from "@/lib/action-labels";
import { ActionLink } from "@/components/ui/actions";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { StatePanel } from "@/components/ui/state-panel";

export default function NotFound() {
  return <>
    <SiteHeader />
    <main id="experiencia" tabIndex={-1}>
      <StatePanel
        eyebrow="Apogee · 404"
        title="Página não encontrada."
        actions={<>
          <ActionLink variant="primary" href="/">{actionLabels.home}</ActionLink>
          <ActionLink variant="secondary" href="/galeria">Conhecer a galeria</ActionLink>
        </>}
      />
    </main>
    <SiteFooter />
  </>;
}

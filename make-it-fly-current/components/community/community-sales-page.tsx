import { annualSummaryPath } from "@/lib/billing/community-navigation";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { ApogeeInterface } from "@/components/site/apogee-design-system";
import { EditorialPageShell } from "@/components/site/editorial-page-shell";
import { RedBullSupport } from "@/components/site/red-bull-support";
import { WORKSHOP_MEDIA_PATH } from "@/lib/eventos/catalogo";
import { CommunityPhotos } from "./community-photos";
import { CommunityPicture } from "./community-picture";
import { CommunityPlans } from "./community-plans";
import { CommunityDirectory } from "./community-directory";
import styles from "./community-editorial.module.css";

import type { PublishedResources } from "./community-deliverables";

const eventPhotos = [
  { src: "/media/community/out-of-office-palestra.webp", position: "50% 29%" },
  { src: "/media/community/workshop-pratica.webp", position: "50% 45%" },
  { src: "/media/community/out-of-office-mesa.webp", position: "50% 56%" },
] as const;

export function CommunitySalesPage({
  preview = false, signedIn = false, subscribed = false, requiresEmailVerification = false, next = "/membros", hasBenefits, resources, checkoutStatus,
}: {
  preview?: boolean;
  signedIn?: boolean;
  subscribed?: boolean;
  requiresEmailVerification?: boolean;
  next?: string;
  hasBenefits?: boolean | null;
  checkoutStatus?: "limited" | "unavailable" | "cancelled";
  resources: PublishedResources;
}) {
  const verifyHref = requiresEmailVerification ? annualSummaryPath(next) : undefined;
  return (
    <ApogeeInterface editorial area="comunidade" identity="community">
      <EditorialPageShell current="community" className={styles.page}>
        <main id="experiencia" tabIndex={-1} data-community-page>
          <section id="inicio" className={styles.hero} aria-labelledby="community-title">
            <div className={`${styles.wrap} ${styles.heroLayout}`}>
              <div className={styles.heroCopy}>
                <h1 id="community-title">Uma comunidade para <em>aprender, criar e conviver</em> com quem constrói com IA</h1>
                <div className={styles.heroActions} data-ap-size="large">
                  {verifyHref ? (
                    <Link data-ap-button="primary" href={verifyHref}>Confirmar meu e-mail</Link>
                  ) : subscribed ? (
                    <Link data-ap-button="primary" href="/membros" prefetch={false}>
                      Acessar meus recursos <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                  ) : (
                    <a data-ap-button="primary" href="#planos">
                      Ver planos <ArrowDown size={17} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
              <CommunityPhotos />
            </div>
          </section>

          <section id="comunidade" className={`${styles.wrap} ${styles.section}`} aria-labelledby="inside-title">
            <h2 id="inside-title" className={styles.directoryTitle}>O que você encontra na <em>Apogee</em></h2>
            <CommunityDirectory resources={resources} subscribed={subscribed} hasBenefits={hasBenefits} />
          </section>

          <section id="planos" tabIndex={-1} className={`${styles.section} ${styles.plansSection}`} aria-labelledby="plans-title">
            <div className={styles.wrap}>
              <h2 id="plans-title" data-annual-stage="plans_view">Escolha seu <em>acesso</em></h2>
              {checkoutStatus === "limited" && <p data-pilot-signal="failed" role="alert" className={styles.note}>Aguarde alguns minutos antes de tentar abrir o checkout novamente.</p>}
              {checkoutStatus === "unavailable" && <p data-pilot-signal="failed" role="alert" className={styles.note}>O checkout não pôde ser aberto agora. Tente novamente em instantes.</p>}
              {checkoutStatus === "cancelled" && <p data-pilot-signal="cancelled" role="status" className={styles.note}>Você saiu do checkout. Pode retomar a assinatura quando quiser.</p>}
              <CommunityPlans verifyHref={verifyHref} preview={preview} signedIn={signedIn} subscribed={subscribed} next={next} resources={resources} />
            </div>
          </section>

          <section id="participar" tabIndex={-1} className={`${styles.wrap} ${styles.section} ${styles.events}`} aria-labelledby="join-title">
            <div>
              <div className={styles.film} aria-hidden="true">
                {eventPhotos.map(photo => (
                  <CommunityPicture key={photo.src} src={photo.src} alt="" style={{ objectPosition: photo.position }}
                    fetchPriority="low" sizes="(max-width: 760px) 30vw, min(14vw, 188px)" />
                ))}
              </div>
              <h2 id="join-title">Encontros da <em>Apogee</em></h2>
              <p className={styles.lead}>Reveja os encontros da comunidade. Acesse as gravações e os álbuns disponíveis.</p>
            </div>
            <div>
              <ul className={styles.eventLinks}>
                <li><Link data-ap-button="secondary" href="/eventos/out-of-office" prefetch={false}>Out of Office · fotos e programação <ArrowUpRight aria-hidden="true" size={17} /></Link></li>
                <li><Link data-ap-button="secondary" href="/evento-openai#workshop-florianopolis" prefetch={false}>Codex Community · gravação <ArrowUpRight aria-hidden="true" size={17} /></Link></li>
                {!preview && <li><a data-ap-button="secondary" href={WORKSHOP_MEDIA_PATH}>{signedIn ? "Ver fotos e vídeos do workshop" : "Entrar para ver fotos e vídeos do workshop"} <ArrowUpRight aria-hidden="true" size={17} /></a></li>}
              </ul>
              <p className={styles.note}>O acesso à gravação do <Link href="/evento-openai" prefetch={false}>Codex Community</Link> é gratuito e independente da assinatura. Use o formulário do workshop para assistir.</p>
            </div>
          </section>

          <RedBullSupport cinematic compact />
        </main>
      </EditorialPageShell>
    </ApogeeInterface>
  );
}

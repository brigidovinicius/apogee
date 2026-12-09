import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ApogeeInterface } from "@/components/site/apogee-design-system";
import { EditorialPageShell } from "@/components/site/editorial-page-shell";
import { RedBullSupport } from "@/components/site/red-bull-support";
import { COMMUNITY_FAQ } from "@/content/community";
import { WORKSHOP_MEDIA_PATH } from "@/lib/eventos/catalogo";
import { CommunityJoinButton } from "./community-funnel";
import { CommunityPlans } from "./community-plans";
import { CommunityDirectory } from "./community-directory";
import styles from "./community-editorial.module.css";

import type { PublishedResources } from "./community-deliverables";

export function CommunitySalesPage({
  preview = false, signedIn = false, subscribed = false, next = "/membros", hasBenefits, resources, checkoutStatus,
}: {
  preview?: boolean;
  signedIn?: boolean;
  subscribed?: boolean;
  next?: string;
  hasBenefits?: boolean | null;
  checkoutStatus?: "limited" | "unavailable" | "cancelled";
  resources: PublishedResources;
}) {
  return (
    <ApogeeInterface editorial area="comunidade" identity="community">
      <EditorialPageShell current="community" className={styles.page}>
        <main id="experiencia" tabIndex={-1} data-community-page>
          <section id="inicio" className={styles.hero} aria-labelledby="community-title">
            <div className={`${styles.wrap} ${styles.heroLayout}`}>
              <div className={styles.heroCopy}>
                <h1 id="community-title">Tire suas ideias do papel com IA.</h1>
                <div className={styles.heroActions}>
                  {subscribed ? (
                    <Link data-ap-button="primary" href="/membros" prefetch={false}>
                      Acessar meus recursos <ArrowUpRight size={17} aria-hidden="true" />
                    </Link>
                  ) : (
                    <>
                      <a className={styles.plansCta} data-ap-button="primary" href="#planos">Ver planos</a>
                      <CommunityJoinButton secondary preview={preview} signedIn={signedIn} next={next} />
                    </>
                  )}
                </div>
              </div>
              <figure className={styles.heroPhoto}>
                <Image src="/media/community/workshop.jpg" alt="Participantes acompanham uma apresentação em uma mesa com notebooks."
                  width={1200} height={900} preload sizes="(max-width: 760px) 92vw, (max-width: 1240px) 42vw, 535px" />
                <figcaption>Encontros presenciais</figcaption>
              </figure>
            </div>
          </section>

          <section id="comunidade" className={`${styles.wrap} ${styles.section}`} aria-labelledby="inside-title">
            <h2 id="inside-title">Benefícios da comunidade</h2>
            <CommunityDirectory resources={resources} signedIn={signedIn} subscribed={subscribed} hasBenefits={hasBenefits} />
          </section>

          <section id="planos" tabIndex={-1} className={`${styles.section} ${styles.plansSection}`} aria-labelledby="plans-title">
            <div className={styles.wrap}>
              <h2 id="plans-title">Escolha seu acesso.</h2>
              {checkoutStatus === "limited" && <p role="alert" className={styles.note}>Aguarde alguns minutos antes de tentar abrir o checkout novamente.</p>}
              {checkoutStatus === "unavailable" && <p role="alert" className={styles.note}>O checkout não pôde ser aberto agora. Tente novamente em instantes.</p>}
              {checkoutStatus === "cancelled" && <p role="status" className={styles.note}>Você saiu do checkout. Pode retomar a assinatura quando quiser.</p>}
              <CommunityPlans preview={preview} signedIn={signedIn} subscribed={subscribed} next={next} />
            </div>
          </section>

          <RedBullSupport cinematic compact />

          <section id="participar" className={`${styles.wrap} ${styles.section} ${styles.events}`} aria-labelledby="join-title">
            <h2 id="join-title">Encontre a comunidade pessoalmente.</h2>
            <div>
              <p className={styles.lead}>Conheça os encontros da Apogee e veja o que já aconteceu. Inscrições e ingressos seguem as condições de cada evento.</p>
              <ul className={styles.eventLinks}>
                <li><Link href="/evento-openai#workshop-florianopolis" prefetch={false}>Ver workshop em Florianópolis</Link></li>
                {!preview && <li><a href={WORKSHOP_MEDIA_PATH}>Ver fotos e vídeos do workshop</a></li>}
                <li><Link href="/galeria" prefetch={false}>Ver fotos do Make It Fly</Link></li>
              </ul>
              <p className={styles.note}>A inscrição no evento <Link href="/evento-openai" prefetch={false}>Codex Community</Link> é independente da assinatura e do cadastro na comunidade.</p>
            </div>
          </section>

          <section id="duvidas" className={`${styles.section} ${styles.faqSection}`} aria-labelledby="faq-title">
            <div className={`${styles.wrap} ${styles.faqLayout}`}>
              <h2 id="faq-title">Dúvidas sobre o acesso.</h2>
              <div className={styles.faq}>
                {COMMUNITY_FAQ.map(item => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </main>
      </EditorialPageShell>
    </ApogeeInterface>
  );
}

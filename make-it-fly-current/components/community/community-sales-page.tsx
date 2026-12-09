import Image from "next/image";
import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { ApogeeInterface } from "@/components/site/apogee-design-system";
import { EditorialPageShell } from "@/components/site/editorial-page-shell";
import { RedBullSupport } from "@/components/site/red-bull-support";
import { COMMUNITY_FAQ } from "@/content/community";
import { WORKSHOP_MEDIA_PATH } from "@/lib/eventos/catalogo";
import { CommunityJoinButton } from "./community-funnel";
import { CommunityPhotos } from "./community-photos";
import { CommunityPlans } from "./community-plans";
import { CommunityDirectory } from "./community-directory";
import styles from "./community-editorial.module.css";

import type { PublishedResources } from "./community-deliverables";

function GuideHighlight({ subscribed }: { subscribed: boolean }) {
  return (
    <article id="trilha" className={styles.guide} aria-labelledby="guide-title">
      <div className={styles.guideArt} aria-hidden="true">
        <Image src="/design-system/recursos/caderno-de-campo.webp" width={768} height={512} alt=""
          sizes="(max-width: 639px) 200px, 260px" />
      </div>
      <div>
        <h3 id="guide-title">Do primeiro prompt ao projeto no ar.</h3>
        <p>O guia do primeiro deploy é um dos módulos da Trilha de Aprendizagem e Implementação. Nele, você aprende a planejar, testar e publicar seu primeiro projeto web com IA.</p>
        {!subscribed && <p className={styles.guideAccess}>Guia exclusivo para membros do plano anual.</p>}
        <Link href={subscribed ? "/membros/trilha" : "#plano-anual"} prefetch={false}>
          {subscribed ? "Abrir a Trilha" : "Conhecer o plano anual"}
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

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
                <h1 id="community-title">Uma comunidade para aprender, criar e conviver com IA e com quem constrói.</h1>
                <div className={styles.heroActions}>
                  {subscribed ? (
                    <Link data-ap-button="primary" href="/membros" prefetch={false}>
                      Acessar meus recursos <ArrowUpRight size={17} aria-hidden="true" />
                    </Link>
                  ) : (
                    <>
                      <CommunityJoinButton preview={preview} signedIn={signedIn} next={next} />
                      <a data-ap-button="secondary" href="#plano-anual">Ver plano anual</a>
                    </>
                  )}
                </div>
              </div>
              <CommunityPhotos />
            </div>
          </section>

          <section id="comunidade" className={`${styles.wrap} ${styles.section}`} aria-labelledby="inside-title">
            <h2 id="inside-title">O que você quer fazer agora?</h2>
            <CommunityDirectory resources={resources} subscribed={subscribed} hasBenefits={hasBenefits} />
            <GuideHighlight subscribed={subscribed} />
          </section>

          <section id="planos" tabIndex={-1} className={`${styles.section} ${styles.plansSection}`} aria-labelledby="plans-title">
            <div className={styles.wrap}>
              <h2 id="plans-title">Escolha seu acesso</h2>
              {checkoutStatus === "limited" && <p role="alert" className={styles.note}>Aguarde alguns minutos antes de tentar abrir o checkout novamente.</p>}
              {checkoutStatus === "unavailable" && <p role="alert" className={styles.note}>O checkout não pôde ser aberto agora. Tente novamente em instantes.</p>}
              {checkoutStatus === "cancelled" && <p role="status" className={styles.note}>Você saiu do checkout. Pode retomar a assinatura quando quiser.</p>}
              <CommunityPlans preview={preview} signedIn={signedIn} subscribed={subscribed} next={next} resources={resources} />
            </div>
          </section>

          <section id="participar" className={`${styles.wrap} ${styles.section} ${styles.events}`} aria-labelledby="join-title">
            <div>
              <h2 id="join-title">Encontros da Apogee</h2>
              <p className={styles.lead}>Às vezes, uma conversa muda o rumo de um projeto. A Apogee surgiu pra fazer esses encontros acontecerem com mais frequência.</p>
            </div>
            <div>
              <ul className={styles.eventLinks}>
                <li><Link href="/evento-openai#workshop-florianopolis" prefetch={false}>Ver workshop em Florianópolis</Link></li>
                {!preview && <li><a href={WORKSHOP_MEDIA_PATH}>{signedIn ? "Ver fotos e vídeos do workshop" : "Entrar para ver fotos e vídeos do workshop"}</a></li>}
                <li><Link href="/galeria" prefetch={false}>Ver fotos do Make It Fly</Link></li>
              </ul>
              <p className={styles.note}>A inscrição no <Link href="/evento-openai" prefetch={false}>Codex Community</Link> é independente da assinatura e do cadastro. Cada encontro tem suas próprias regras de participação.</p>
            </div>
          </section>

          <RedBullSupport cinematic compact />

          <section id="duvidas" className={`${styles.section} ${styles.faqSection}`} aria-labelledby="faq-title">
            <div className={`${styles.wrap} ${styles.faqLayout}`}>
              <h2 id="faq-title">Dúvidas frequentes</h2>
              <div className={styles.faq}>
                {COMMUNITY_FAQ.map(item => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                  </details>
                ))}
                <a className={styles.backToPlans} data-ap-button="secondary" href="#planos">
                  Voltar aos planos <ArrowUp size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>
        </main>
      </EditorialPageShell>
    </ApogeeInterface>
  );
}

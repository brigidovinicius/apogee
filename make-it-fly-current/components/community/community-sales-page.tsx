import { annualSummaryPath } from "@/lib/billing/community-navigation";
import { educationTracks } from "@/lib/deliverables/education-tracks";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ApogeeInterface } from "@/components/site/apogee-design-system";
import { EditorialPageShell } from "@/components/site/editorial-page-shell";
import { RedBullSupport } from "@/components/site/red-bull-support";
import { WORKSHOP_MEDIA_PATH } from "@/lib/eventos/catalogo";
import { CommunityPhotos } from "./community-photos";
import { CommunityPlans } from "./community-plans";
import { CommunityDirectory } from "./community-directory";
import styles from "./community-editorial.module.css";

import type { PublishedResources } from "./community-deliverables";

function GuideHighlight({ subscribed }: { subscribed: boolean }) {
  return (
    <article id="trilha" className={styles.guide} aria-labelledby="guide-title">
      <div className={styles.guideArt} aria-hidden="true">
        <Image src="/design-system/recursos/chave-engrenagem.webp" width={768} height={512} alt=""
          sizes="(max-width: 639px) 200px, 260px" />
      </div>
      <div>
        <h3 id="guide-title">Crie sua equipe de funcionários IA.</h3>
        <p>Na Trilha de Implementação, teste uma equipe de agentes, configure o Grok Bot e escolha quais tarefas delegar.</p>
        <div className={styles.sample} data-annual-stage="guide_sample">
          <p><strong>Experimente com um edital fictício.</strong> A taxa aumenta em 9 de março. As inscrições terminam em 22 de março. Qual data você salvaria?</p>
          <p><strong>Resposta do agente.</strong> “Salvar 22 de março para a inscrição. Lembrar em 8 de março se quiser pagar a taxa menor. O edital não informa o horário.”</p>
          <p>Confira cada data no texto antes de delegar o envio. <Link href="/guias/testar-agente-ia">Ver o teste completo</Link></p>
        </div>
        {!subscribed && <p className={styles.guideAccess}>Os três módulos de Equipe IA estão incluídos no plano anual.</p>}
        <Link data-ap-button="secondary" href={subscribed ? educationTracks.implementacao.href : "#plano-anual"} prefetch={false}>
          {subscribed ? "Abrir a Trilha de Implementação" : "Conhecer o plano anual"}
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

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
                <h1 id="community-title">Uma comunidade para aprender, criar e conviver com quem constrói com IA</h1>
                <div className={styles.heroActions} data-ap-size="large">
                  {verifyHref ? (
                    <Link data-ap-button="primary" href={verifyHref}>Confirmar meu e-mail</Link>
                  ) : subscribed ? (
                    <Link data-ap-button="primary" href="/membros" prefetch={false}>
                      Acessar meus recursos <ArrowUpRight size={17} aria-hidden="true" />
                    </Link>
                  ) : (
                    <a data-ap-button="primary" href="#planos">
                      Escolher meu acesso <ArrowUpRight size={17} aria-hidden="true" />
                    </a>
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
              <h2 id="plans-title" data-annual-stage="plans_view">Escolha seu acesso</h2>
              {checkoutStatus === "limited" && <p role="alert" className={styles.note}>Aguarde alguns minutos antes de tentar abrir o checkout novamente.</p>}
              {checkoutStatus === "unavailable" && <p role="alert" className={styles.note}>O checkout não pôde ser aberto agora. Tente novamente em instantes.</p>}
              {checkoutStatus === "cancelled" && <p role="status" className={styles.note}>Você saiu do checkout. Pode retomar a assinatura quando quiser.</p>}
              <CommunityPlans verifyHref={verifyHref} preview={preview} signedIn={signedIn} subscribed={subscribed} next={next} resources={resources} />
            </div>
          </section>

          <section id="participar" tabIndex={-1} className={`${styles.wrap} ${styles.section} ${styles.events}`} aria-labelledby="join-title">
            <div>
              <h2 id="join-title">Encontros da Apogee</h2>
              <p className={styles.lead}>Reveja os encontros da comunidade. Acesse as gravações e os álbuns disponíveis.</p>
            </div>
            <div>
              <ul className={styles.eventLinks}>
                <li><Link data-ap-button="secondary" href="/eventos/out-of-office" prefetch={false}>Out of Office · fotos e programação</Link></li>
                <li><Link data-ap-button="secondary" href="/evento-openai#workshop-florianopolis" prefetch={false}>Codex Community · gravação</Link></li>
                {!preview && <li><a data-ap-button="secondary" href={WORKSHOP_MEDIA_PATH}>{signedIn ? "Ver fotos e vídeos do workshop" : "Entrar para ver fotos e vídeos do workshop"}</a></li>}
                <li><Link data-ap-button="secondary" href="/galeria" prefetch={false}>Ver fotos do Make It Fly</Link></li>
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

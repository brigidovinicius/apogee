import { Suspense, type ReactNode } from "react";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { McpConnectionStrip } from "@/components/site/mcp-connect-link";
import { RedBullSupport } from "@/components/site/red-bull-support";
import { HomeRadar } from "./home-radar";
import { COMMUNITY_SIGNUP_PATH } from "@/content/community-offer";
import { getCurrentMember } from "@/lib/members/dal";
import { publishedResourceAvailability } from "@/lib/members/resource-availability";
import { CommunityResourceCards } from "@/components/community/community-resource-cards";
import { HomeStar } from "./home-star";
import styles from "./journal-home.module.css";

function EntryCard({ id, theme, title, href, action, picture, children }: {
  id: string; theme: string; title: string; href: string;
  action: string; picture: ReactNode; children: ReactNode;
}) {
  return <li className={styles.entry}>
    <article aria-labelledby={id}>
      <div className={styles.entryPicture}>{picture}</div>
      <div className={styles.entryBody}>
        <p className={styles.entryMeta}>{theme}</p>
        <h3 className={styles.entryTitle} id={id}>{title}</h3>
        <p className={styles.entrySummary}>{children}</p>
        <Link className={styles.entryAction} href={href} prefetch={false}>{action}</Link>
      </div>
    </article>
  </li>;
}

export async function EditorialHome() {
  const hasSessionCookie = Boolean(getSessionCookie(await headers()));
  const [resources, member] = await Promise.all([
    publishedResourceAvailability(),
    hasSessionCookie ? getCurrentMember() : null,
  ]);
  const entryHref = member ? "/membros" : COMMUNITY_SIGNUP_PATH;
  const entryLabel = member ? "Minha comunidade" : "Criar conta gratuita";
  return <div className={styles.page}>
    <SiteHeader current="home" prefetch={false} adaptive tone="light" />
    <main id="experiencia" tabIndex={-1}>
      <section className={styles.intro} aria-labelledby="home-title">
        <div className={styles.introHeading}>
          <h1 id="home-title">Uma comunidade para criar com IA.</h1>
          <p className={styles.introLead}>Encontre oportunidades no Radar, consulte ofertas de parceiros e troque ideias com quem está construindo com IA.</p>
          <div className={styles.introActions}>
            <Link data-ap-button="primary" className={styles.heroPrimary} href={entryHref} prefetch={false}>{entryLabel}<ArrowUpRight aria-hidden="true" size={16} /></Link>
            <Link data-ap-button="secondary" className={styles.heroSecondary} href="#radar">Explorar o Radar</Link>
          </div>
          {!member && <p className={styles.entryNote}>Sem cartão. Até 10 consultas por mês no Radar e 10 em Benefícios.</p>}
        </div>
        <div className={styles.heroBrand}>
          <HomeStar />
          <div data-ap-signature="" className={styles.communityWord} lang="en" aria-hidden="true">Building<br />the future.</div>
        </div>
      </section>
      <section className={styles.radarSection} id="radar" aria-labelledby="home-opportunities-title">
        <div className={styles.sectionHeading}>
          <h2 data-ap-title="" id="home-opportunities-title">Oportunidades em destaque</h2>
          <Link className={styles.inlineAction} href="/oportunidades" prefetch={false}>Ver catálogo completo</Link>
        </div>
        <Suspense fallback={<p className={styles.catalogueMessage} role="status">Consultando as oportunidades do Radar…</p>}>
          <HomeRadar presentation="carousel" classNames={styles} />
        </Suspense>
      </section>
      <McpConnectionStrip className={styles.integrationStrip} />

      <section className={styles.resourceBand} id="recursos" aria-labelledby="home-resources-title">
        <div className={styles.featureLayout}>
          <div data-ap-reveal="" className={styles.sectionHeading}>
            <h2 data-ap-title="" id="home-resources-title">Recursos da comunidade</h2>
            <Link className={styles.inlineAction} href="/comunidade#participar" prefetch={false}>Eventos presenciais</Link>
          </div>
          <CommunityResourceCards resources={resources} destination="home" />
          <Link className={styles.inlineAction} href="/comunidade" prefetch={false}>Conhecer a comunidade</Link>
        </div>
      </section>

      <div className={styles.supportStrip}><RedBullSupport /></div>

      <section className={styles.featureBand} aria-labelledby="home-explore-title">
        <div className={styles.featureLayout}>
          <div data-ap-reveal="" className={styles.sectionHeading}><h2 data-ap-title="" id="home-explore-title">Blog e coleção Apogee</h2></div>
          <ul className={styles.entryGrid} aria-label="Destaques da Apogee">
            <EntryCard id="home-knowledge-title" theme="Conhecimento"
              title="Uma ideia pode levar você mais longe." href="/blog" action="Descobrir leituras"
              picture={<Image src="/media/earth-v2/earth-desktop-960.webp" alt="Terra vista do espaço, imagem da Apogee" width={960} height={540} sizes="(max-width: 760px) 100vw, 50vw" />}>
              Ciência e tecnologia.
            </EntryCard>
            <EntryCard id="home-collection-title" theme="Builders Club"
              title="Vista o que você cria." href="/loja" action="Conhecer a coleção"
              picture={<Image className={styles.collectionImage} src="/images/loja/moletom-frente.jpg" alt="Moletom da Apogee" width={1254} height={1254} sizes="(max-width: 760px) 100vw, 50vw" />}>
              Peças do Builders Club.
            </EntryCard>
          </ul>
        </div>
      </section>

      <section className={styles.community} aria-labelledby="home-community-title">
        <div className={styles.communityCopy}>
          <h2 data-ap-title="" id="home-community-title">Escolha como participar</h2>
          <p>Comece com uma conta gratuita. Veja o que a assinatura anual inclui se precisar de acesso completo ao Radar.</p>
          <Link className={styles.inlineAction} href="/comunidade#planos" prefetch={false}>Comparar os planos</Link>
        </div>
        <article className={styles.experience} aria-labelledby="home-experience-title">
          <Image className={styles.eventArt} src="/brand/apogee-star.svg" alt="" width={703} height={870} sizes="100px" />
          <div><p>Evento gratuito</p><h3 id="home-experience-title">Codex Community</h3>
            <p>Um encontro para colocar a inteligência artificial em prática.</p>
            <Link href="/evento-openai" prefetch={false}>Conhecer o evento</Link>
          </div>
        </article>
      </section>
    </main>
    <SiteFooter />
  </div>;
}

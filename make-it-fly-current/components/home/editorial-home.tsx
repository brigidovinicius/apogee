import { educationTracks } from "@/lib/deliverables/education-tracks";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { McpConnectionStrip } from "@/components/site/mcp-connect-link";
import { RedBullSupport } from "@/components/site/red-bull-support";
import { OUT_OF_OFFICE_PHOTOS } from "@/lib/eventos/catalogo";
import { PATH as eventPath, START, eventTiming } from "@/lib/eventos/out-of-office/event";
import { communityAccess } from "@/lib/billing/community-store";
import { COMMUNITY_PLANS_PATH } from "@/content/community-offer";
import { products } from "@/lib/store/products";
import { getCurrentMember } from "@/lib/members/dal";
import { BenefitsCarousel, CollectionCarousel } from "./collection-carousel";
import { benefitStartupScript } from "./benefit-scroll";
import { CreationScene } from "./creation/creation-scene";
import styles from "./journal-home.module.css";

const memberBenefitCards = [
  {
    key: "ferramentas",
    action: "Ver ferramentas",
    title: "Caixa de Ferramentas",
    description: "Uma curadoria de conteúdo para dar superpoderes à sua IA.",
    href: "/membros/ferramentas",
    image: "/media/community/home-ferramentas.webp",
    imageAlt: "Transforme ideias em diagramas com o Excalidraw. Copie o prompt para começar na sua IA.",
  },
  {
    key: "trilha",
    action: "Abrir trilha",
    title: educationTracks.implementacao.name,
    description: "Monte sua equipe de agentes e pratique a delegação de tarefas com IA.",
    href: educationTracks.implementacao.href,
    image: "/design-system/recursos/chave-engrenagem.webp",
    imageAlt: "",
  },
  {
    key: "radar",
    action: "Explorar o Radar",
    title: "Radar de Oportunidades",
    description: "Acompanhe eventos, cursos e oportunidades de formação que combinam com seu perfil e seus interesses.",
    href: "/oportunidades",
    image: "/media/community/home-radar.webp",
    imageAlt: "Imagine Cup 2027. Prêmio de US$ 250.000 em dinheiro para o primeiro lugar geral.",
  },
  {
    key: "beneficios",
    action: "Ver benefícios",
    title: "Benefícios",
    description: "Encontre descontos e créditos de parceiros e confira as condições de cada oferta.",
    href: "/beneficios",
    image: "/media/community/home-beneficios.webp",
    imageAlt: "HostGator. Até 83% de desconto em hospedagem conforme o plano e o ciclo contratados.",
  },
];

export function HomeEvents() {
  const { open, past } = eventTiming();
  const events = [
    {
      href: past ? OUT_OF_OFFICE_PHOTOS.href : eventPath,
      label: past
        ? <><time dateTime={START}>18/12/2026</time> · Evento encerrado</>
        : <time dateTime={START}>18 de dezembro · 10h às 22h</time>,
      title: "Out of Office",
      description: "Workshop de agentes de IA, coworking e Sunset Party no Portofino, em Florianópolis.",
      action: past ? OUT_OF_OFFICE_PHOTOS.label : open ? "Ver programação e ingresso" : "Ver programação",
    },
    {
      href: "/evento-openai",
      label: "Gravação gratuita",
      title: "Codex Community",
      description: "Um encontro para colocar a inteligência artificial em prática.",
      action: "Acessar gravação",
    },
  ];
  return (
    <section id="eventos" className={styles.experienceSection} data-home-scene="evento" aria-label="Eventos da Apogee">
      {events.map(event => (
        <article key={event.href} className={styles.experience}>
          <Image className={styles.eventArt} src="/brand/apogee-star.svg" alt="" width={703} height={870} sizes="100px" />
          <div>
            <p>{event.label}</p>
            <h2>{event.title}</h2>
            <p>{event.description}</p>
            {/* A câmera usa a política do documento do álbum, diferente da home. */}
            {event.href === OUT_OF_OFFICE_PHOTOS.href
              ? <a data-ap-button="secondary" aria-label={`${event.action} · ${event.title}`} href={event.href}>{event.action}</a>
              : <Link data-ap-button="secondary" href={event.href} prefetch={false} aria-label={`${event.action} · ${event.title}`}>{event.action}</Link>}
          </div>
        </article>
      ))}
    </section>
  );
}

export async function EditorialHome() {
  const hasSessionCookie = Boolean(getSessionCookie(await headers()));
  const member = hasSessionCookie ? await getCurrentMember() : null;
  const annual = member
    ? await communityAccess(member.id, process.env.STRIPE_MODE !== "test").catch(() => null)
    : null;
  // Quem já pagou confirma o e-mail na área de membros.
  const entry = annual?.active || annual?.requiresEmailVerification
    ? { href: "/membros", label: "Minha comunidade" }
    : { href: "/comunidade", label: "Conhecer a comunidade" };
  return <div className={styles.page} data-creation-home="" data-ap-layout="home">
    <SiteHeader current="home" prefetch={false} adaptive tone="light" />
    <main id="experiencia" tabIndex={-1}>
      <section className={styles.intro} aria-labelledby="home-title">
        <div className={styles.introHeading}>
          <h1 id="home-title"><span>Uma comunidade</span>{" "}<span>para quem <em>cria</em> com IA.</span></h1>
          <div className={styles.introActions} data-ap-size="large">
            <Link
              data-ap-button="primary"
              className={styles.heroPrimary}
              href={entry.href}
              prefetch={false}
            >
              {entry.label}<ArrowRight aria-hidden="true" size={16} />
            </Link>
            {!member && <Link data-ap-button="secondary" href={COMMUNITY_PLANS_PATH} prefetch={false}>Comparar planos</Link>}
          </div>
        </div>
        <CreationScene />
        <div className={styles.paper} aria-hidden="true"><div data-opening-paper="" /></div>
      </section>
      <section id="comunidade" className={styles.communitySummary} aria-labelledby="home-community-title">
        <BenefitsCarousel>
          <article>
            <a href="#eventos" className={styles.benefitLink} aria-labelledby="home-benefit-experiencias home-action-experiencias">
              <div className={styles.benefitMedia}>
                <Image
                  className={styles.benefitPhoto}
                  src="/media/community/workshop.jpg"
                  alt="Participantes em um workshop presencial da Apogee."
                  width={1200}
                  height={900}
                  fetchPriority="low"
                  unoptimized
                />
              </div>
              <div className={styles.benefitCopy}>
                <h3 id="home-benefit-experiencias">Experiências no mundo real</h3>
                <p>Prioridade em listas de eventos presenciais organizados pela Apogee.</p>
              </div>
            <span data-ap-button="secondary" className={styles.benefitAction} id="home-action-experiencias">Ver encontros <ArrowRight aria-hidden="true" size={17} /></span>
            </a>
          </article>
          {memberBenefitCards.map(card => (
            <article key={card.key}>
              <Link
                className={styles.benefitLink}
                href={card.href}
                aria-labelledby={"home-benefit-" + card.key + " home-action-" + card.key}
                prefetch={false}
              >
                <div className={styles.benefitMedia}>
                  <Image
                    data-benefit-print={card.key}
                    src={card.image}
                    alt={card.imageAlt}
                    width={600}
                    height={400}
                    fetchPriority="low"
                    unoptimized
                  />
                </div>
                <div className={styles.benefitCopy}>
                  <h3 id={"home-benefit-" + card.key}>{card.title}</h3>
                  <p>{card.description}</p>
                </div>
                <span data-ap-button="secondary" className={styles.benefitAction} id={"home-action-" + card.key}>{card.action} <ArrowRight aria-hidden="true" size={17} /></span>
              </Link>
            </article>
          ))}
        </BenefitsCarousel>
        <script dangerouslySetInnerHTML={{ __html: benefitStartupScript() }} />
      </section>
      <McpConnectionStrip className={styles.integrationStrip} />
      <RedBullSupport cinematic />

      <CollectionCarousel>
        {products.map(product => {
          const photo = product.photos[0];
          const cover = "homeCover" in product ? product.homeCover : photo;
          return (
            <article key={product.slug} className={styles.collectionCard}
              aria-labelledby={`home-${product.slug}`}>
              <div className={styles.entryPicture}>
                <Image className={styles.collectionImage} src={cover.src} alt={photo.alt}
                  width={cover.width} height={cover.height} sizes="(max-width: 600px) 92vw, (max-width: 900px) 46vw, (min-width: 1440px) 424px, 31vw" />
              </div>
              <div className={styles.collectionCopy}>
                <h3 className={styles.entryTitle} id={`home-${product.slug}`}>{product.name}</h3>
                <a data-ap-button="secondary" href={`/loja#title-${product.slug}`} aria-label={`Ver peça · ${product.name}`}>
                  Ver peça <ArrowRight aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })}
      </CollectionCarousel>

      <HomeEvents />
    </main>
    <div className={styles.footerScene} data-home-scene="rodape"><SiteFooter /></div>
  </div>;
}

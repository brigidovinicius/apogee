import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { McpConnectionStrip } from "@/components/site/mcp-connect-link";
import { RedBullSupport } from "@/components/site/red-bull-support";
import { products } from "@/lib/store/products";
import { getCurrentMember } from "@/lib/members/dal";
import { CollectionCarousel } from "./collection-carousel";
import { CreationScene } from "./creation/creation-scene";
import styles from "./journal-home.module.css";

export async function EditorialHome() {
  const hasSessionCookie = Boolean(getSessionCookie(await headers()));
  const member = hasSessionCookie ? await getCurrentMember() : null;
  const entryHref = member ? "/membros" : "/comunidade";
  const entryLabel = member ? "Minha comunidade" : "Criar conta gratuita";
  return <div className={styles.page} data-creation-home="">
    <SiteHeader current="home" prefetch={false} adaptive tone="light" />
    <main id="experiencia" tabIndex={-1}>
      <section className={styles.intro} aria-labelledby="home-title">
        <div className={styles.introHeading}>
          <h1 id="home-title">Uma comunidade para quem cria com IA.</h1>
          <Link data-ap-button="primary" className={styles.heroPrimary} href={entryHref} prefetch={false}>
            {entryLabel}<ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </div>
        <CreationScene />
      </section>
      <section id="comunidade" className={styles.communitySummary} aria-labelledby="home-community-title">
        <h2 id="home-community-title">Benefícios de ser membro</h2>
        <div className={styles.benefitGrid} tabIndex={0} role="region" aria-label="Entregas da comunidade">
<article className={styles.workshopCard}><h3>Experiências no mundo real</h3><p>Prioridade em listas de eventos presenciais organizados pela Apogee.</p></article>
<article>
<svg className={styles.benefitMotif} aria-hidden="true" viewBox="0 0 160 100"><g><path d="m37 43 43-22 43 22-43 22z"/><path d="m37 54 43 22 43-22m-86 11 43 22 43-22"/><path d="m58 32 43 22" opacity=".48"/></g></svg>
<h3>Caixa de Ferramentas</h3><p>Uma curadoria de skills e ferramentas para usar no seu dia a dia com IA.</p></article>
<article>
<svg className={styles.benefitMotif} aria-hidden="true" viewBox="0 0 160 100"><path d="M24 76h36V51h39V25h37" strokeDasharray="3 3"/><g fill="#152c44"><circle cx="24" cy="76" r="5"/><circle cx="60" cy="51" r="5"/><circle cx="99" cy="25" r="5"/><circle cx="136" cy="25" r="5"/></g></svg>
<h3>Trilha de Implementação</h3><p>Guias passo a passo para iniciar projetos e otimizar processos com IA.</p></article>
<article>
<svg className={styles.benefitMotif} aria-hidden="true" viewBox="0 0 160 100"><circle cx="80" cy="50" r="40"/><circle cx="80" cy="50" r="25" opacity=".65"/><circle cx="80" cy="50" r="10" opacity=".45"/><path d="m80 50 29-27"/><circle cx="60" cy="64" r="2.8" fill="currentColor"/><circle cx="103" cy="29" r="2.8" fill="currentColor"/></svg>
<h3>Radar de Oportunidades</h3><p>Acompanhe eventos, cursos e oportunidades de formação que combinam com seu perfil e seus interesses.</p></article>
<article>
<svg className={styles.benefitMotif} aria-hidden="true" viewBox="0 0 160 100"><path d="M35 29h90v14a8 8 0 0 0 0 16v14H35V59a8 8 0 0 0 0-16z"/><path d="M96 30v5m0 7v5m0 7v5m0 7v5" opacity=".65"/><path d="m59 61 16-20"/><circle cx="60" cy="44" r="3"/><circle cx="74" cy="58" r="3"/></svg>
<h3>Benefícios</h3><p>Encontre descontos e créditos de parceiros e confira as condições de cada oferta.</p></article>
</div>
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
                  width={cover.width} height={cover.height} sizes="(max-width: 600px) 82vw, (max-width: 900px) 42vw, (min-width: 1440px) 430px, 31vw" />
              </div>
              <div className={styles.collectionCopy}>
                <h3 className={styles.entryTitle} id={`home-${product.slug}`}>
                  <a href={`/loja#title-${product.slug}`}>{product.name}</a>
                </h3>
              </div>
            </article>
          );
        })}
      </CollectionCarousel>

      <section className={styles.experienceSection} data-home-scene="evento" aria-labelledby="home-experience-title">
        <div className={styles.experience}>
          <Image className={styles.eventArt} src="/brand/apogee-star.svg" alt="" width={703} height={870} sizes="100px" />
          <div><p>Evento gratuito</p><h2 id="home-experience-title">Codex Community</h2>
            <p>Um encontro para colocar a inteligência artificial em prática.</p>
            <Link href="/evento-openai" prefetch={false}>Conhecer o evento</Link>
          </div>
        </div>
      </section>
    </main>
    <div className={styles.footerScene} data-home-scene="rodape"><SiteFooter /></div>
  </div>;
}

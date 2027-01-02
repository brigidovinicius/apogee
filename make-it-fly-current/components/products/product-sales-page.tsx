import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown, ArrowUpRight, BookOpen, ChartNoAxesColumnIncreasing, Check, Clock,
  CreditCard, FileText, Layers, MonitorPlay, Plus,
} from "lucide-react";
import { AI_TEAM_SLUG, productTitle, type Product, type ProductTitle } from "@/content/products";
import Pricing from "@/components/ui/pricing-7";
import { ProductSample, ProductFooter } from "./product-interactions";
import { CourseFaq } from "./course-faq";
import { CoursePath } from "./course-path";
import { GrokCheckout, GrokNotice, GrokPixelScope } from "./grok-checkout";
import { BotDemo } from "./bot-demo";
import styles from "./product.module.css";
import "./grok-offer.css";

const icons = {
  monitor: MonitorPlay, layers: Layers, level: ChartNoAxesColumnIncreasing,
  payment: CreditCard, book: BookOpen, clock: Clock, text: FileText,
};

function Title({ text, emphasis }: ProductTitle) {
  return <>{text}{emphasis && <> <em>{emphasis}</em></>}</>;
}

function money(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function PurchaseLink({ product, compact = false }: { product: Product; compact?: boolean }) {
  const { checkout } = product.offer;
  if (!checkout) return <a href="#oferta" data-ap-button="primary" className={compact ? styles.headerAction : styles.primary}>{product.action}</a>;
  return (
    <a href={checkout.url} className={compact ? styles.headerAction : styles.primary} data-ap-button="checkout" data-ap-size={compact ? "standard" : "large"} referrerPolicy="no-referrer">
      {compact ? "Comprar" : product.checkoutLabel ?? "Comprar agora"}
      <ArrowUpRight size={18} aria-hidden="true" />
    </a>
  );
}

function CourseAccess() {
  return (
    <p className={styles.terms}>
      Já tem o plano anual da Apogee?{" "}
      <a href="/membros/trilha/implementacao?capitulo=2" data-grok-subscriber>Acesse o curso incluído no plano.</a>
    </p>
  );
}

function Offer({ product, meta }: { product: Product; meta:boolean }) {
  const { checkout, includes, announcedPriceInCents } = product.offer;
  const amount = checkout?.priceInCents ?? announcedPriceInCents;
  const email = "contato@apogee.community";
  if (product.slug === AI_TEAM_SLUG && checkout) {
    return (
      <Pricing label="Treinamento Grok Bot" title={<>Aprenda a criar agentes de IA que trabalham <em>enquanto você dorme</em></>}
        features={includes} price={money(checkout.priceInCents)} memberAccess={<CourseAccess />}>
        <GrokCheckout url={checkout.url} className={styles.primary} meta={meta}>
          {product.checkoutLabel ?? "Comprar agora"}<ArrowUpRight size={18} aria-hidden="true" />
        </GrokCheckout>
      </Pricing>
    );
  }

  return (
    <section id="oferta" className={styles.offer} aria-labelledby="offer-title">
      <div className={`${styles.wrap} ${styles.split}`}>
        <div>
          <h2 id="offer-title"><Title {...product.title} /></h2>
          <ul>
            {includes.map(item => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}
          </ul>
        </div>
        <div className={styles.purchase}>
          {amount !== undefined && (
            <p className={styles.price} data-grok-price={product.slug === AI_TEAM_SLUG || undefined}>
              {money(amount)}
            </p>
          )}
          {checkout ? <>
            <p><strong>Pagamento único.</strong> Sem renovação automática.</p>
            <PurchaseLink product={product} />
          </> : <>
            <p><strong>{product.offer.interestTitle}</strong></p>
            <p>{product.offer.interestText}</p>
            <small><a href={`mailto:${email}`}>{email}</a></small>
            {product.slug === AI_TEAM_SLUG && <CourseAccess />}
          </>}
        </div>
      </div>
    </section>
  );
}

export function ProductSalesPage({ product, meta=false, pixelId }: { product: Product; meta?:boolean; pixelId?:string }) {
  const { title, about, sample } = product;
  const botTheme = product.theme === "bot";
  const demo = botTheme && product.demo?.team.length ? product.demo : null;
  const isCourse = product.slug === AI_TEAM_SLUG;
  const story = isCourse ? about.story : undefined;
  const facts = (
    <dl className={styles.facts}>
      {product.facts.map(({ icon, label, value }) => {
        const Icon = icons[icon];
        return <div key={label}>
          <dt><Icon size={30} strokeWidth={1.45} aria-hidden="true" />{label}</dt>
          <dd>{value}</dd>
        </div>;
      })}
    </dl>
  );
  const aboutCopy = (
    <div>
      {about.text && <p className={styles.copy}>{about.text}</p>}
      <a data-ap-button="secondary" className={styles.jump} href="#conteudo">Ver conteúdo <ArrowDown size={17} aria-hidden="true" /></a>
    </div>
  );
  return (
    <div data-course-offer={isCourse || undefined} className={botTheme ? `${styles.page} ${styles.bot}` : styles.page}>
      <header className={`${styles.header} ${styles.wrap}`}>
        <Link className={styles.logo} href="/" prefetch={false} aria-label="Apogee - início">
          <Image src="/brand/apogee-logo-white.svg" alt="" width={130} height={80} loading="eager" />
        </Link>
        <nav aria-label="Navegação do produto">
          {demo && <a href="#equipe">Demonstração</a>}
          {!isCourse && <a href="#sobre">{about.label}</a>}
          <a href="#conteudo">{isCourse ? "O curso" : "Conteúdo"}</a>
          {isCourse && <a href="#oferta">Oferta</a>}
          <a href="#duvidas">Dúvidas</a>
        </nav>
        {!isCourse && <PurchaseLink product={product} compact />}
      </header>
      {isCourse && <link rel="preload" as="font" href="/brand/fonts/ApogeeCurso-Latin.woff" type="font/woff" crossOrigin="anonymous" />}
      <main id="experiencia" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="product-name">
          {!botTheme && product.cover && <div className={styles.backdrop}>
            <Image src={product.cover} fill alt="" sizes="100vw" unoptimized fetchPriority="high" loading="eager" />
          </div>}
          <div className={styles.wrap}>
            <div className={styles.pitch} data-grok-intro={isCourse || undefined}>
              {isCourse ? <div className="grok-title">
                <h1 id="product-name"><Title {...(product.headline ?? title)} /></h1>
                <p>Feita sob medida para o seu dia a dia.</p>
              </div> : <h1 id="product-name"><Title {...title} /></h1>}
              {product.category && <p><strong>{product.category}</strong>{" "}{product.description}</p>}
              <div className={styles.decision}>
                {isCourse ? (
                  <p className="grok-intro-copy">
                    <strong>Treinamento Grok Bot</strong>
                    <span>que trabalham por você</span>
                  </p>
                ) : (
                  <div className={styles.actions}>
                    <PurchaseLink product={product} />
                    {sample && <ProductSample key={product.slug} sample={sample} name={productTitle(title)} />}
                  </div>
                )}
              </div>
            </div>
            {isCourse && pixelId && <GrokNotice />}
            {demo ? <div id="equipe"><BotDemo team={demo.team} />{facts}</div> : facts}
          </div>
        </section>

        {!isCourse && <section id="sobre" className={`${styles.wrap} ${styles.split} ${styles.about}`} aria-labelledby="about-title">
          <div>
            <h2 id="about-title"><Title {...about.title} /></h2>
            {about.illustration && aboutCopy}
          </div>
          {about.illustration ? (
            <div className={styles.illustration}>
              <Image src={about.illustration} fill sizes="(max-width: 760px) 100vw, 46vw" alt={about.alt ?? ""} />
            </div>
          ) : aboutCopy}
        </section>}

        {isCourse ? (
          <section id="conteudo" className={`${styles.wrap} ${styles.contents} grok-path`} aria-labelledby="contents-title">
            <h2 id="contents-title"><Title {...product.contentsTitle} /></h2>
            <CoursePath modules={product.contents} />
          </section>
        ) : (
          <section id="conteudo" className={`${styles.wrap} ${styles.split} ${styles.contents}`} aria-labelledby="contents-title">
            <div>
              <h2 id="contents-title"><Title {...product.contentsTitle} /></h2>
              {!!product.references?.length && (
                <nav className={styles.references} data-in-demo={demo ? true : undefined} aria-label="Referências do conteúdo">
                  <p className={styles.kicker}>Referências</p>
                  {product.references.map(({ label, url }) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">
                      {label}<ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  ))}
                </nav>
              )}
            </div>
            <div className={styles.accordion}>
              {product.contents.map(({ title, items, insight }, index) => (
                <details key={title} data-grok-open={insight}>
                  <summary data-ap-disclosure=""><span>{String(index + 1).padStart(2, "0")}</span>{title}<Plus size={21} aria-hidden="true" /></summary>
                  <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
                </details>
              ))}
            </div>
          </section>
        )}

        {story && <aside id="sobre" className={styles.wrap+" grok-example"} aria-labelledby="rosa-title">
          <div className="grok-travel">
            <h2 id="rosa-title">O intercâmbio <em>da Rosa</em></h2>
            <div className="grok-photo">
              <Image src={story.travel.src} alt={story.travel.alt} width={825} height={1100}
                sizes="(max-width: 760px) 62vw, (max-width: 1100px) 32vw, 364px" loading="lazy" />
              <svg className="grok-flight" viewBox="0 0 165 102" fill="none" aria-hidden="true">
                <path d="M3 94C45 99 110 57 80 39C56 26 43 101 133 24" stroke="currentColor" strokeWidth="2.5" strokeDasharray="4 6" strokeLinecap="round"/>
                <path d="M121 15L159 4L140 42L136 25Z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/>
                <path d="M136 25L153 10" stroke="white" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </div>
          </div>
          <div className="grok-story">
            <ol className="grok-conversation" aria-label="Conversa ilustrativa entre Rosa e o Grok Bot" role="list">
              {story.messages.map(({ sender, text }) => (
                <li key={text} data-sender={sender}>
                  <strong>{sender}</strong>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            <figure className="grok-ride">
              <div className="grok-map">
                <Image src="/images/produtos/uber-embarque.webp" alt="Mapa do trajeto do carro até o hotel" width={1860} height={846} unoptimized loading="lazy" />
              </div>
              <figcaption>
                <div className="grok-arrival">
                  <strong>Seu Uber chega em 5 min</strong>
                  <span>Simulação</span>
                </div>
                <p>Embarque na entrada do hotel</p>
                <div className="grok-driver">
                  <Image src="/images/produtos/uber-motorista.webp" alt="" width={360} height={240} unoptimized loading="lazy" />
                  <div>
                    <strong>Jonh · 4,9 <span aria-label="estrelas" role="img">★</span></strong>
                    <p>Toyota Corolla prata</p>
                  </div>
                  <span>AA 00 XX</span>
                </div>
              </figcaption>
            </figure>
          </div>
        </aside>}
        <GrokPixelScope key={product.slug} id={isCourse ? pixelId : undefined}>
        <Offer product={product} meta={meta} />

        {isCourse ? <CourseFaq product={product} /> : (
          <section id="duvidas" className={`${styles.wrap} ${styles.split}`} aria-labelledby="faq-title">
            <h2 id="faq-title">Dúvidas <em>frequentes</em></h2>
            <div className={styles.accordion}>
              {product.faq.map(({ question, answer, link, insight }) => (
                <details key={question} data-grok-open={insight}>
                  <summary data-ap-disclosure="">{question}<Plus size={21} aria-hidden="true" /></summary>
                  <p>
                    {answer}
                    {link && <> <a href={link.url} target="_blank" rel="noreferrer">{link.label}</a></>}
                  </p>
                </details>
              ))}
            </div>
          </section>
        )}
        </GrokPixelScope>
      </main>
      <ProductFooter stripeCheckout={isCourse && Boolean(product.offer.checkout)} />
    </div>
  );
}

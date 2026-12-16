import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown, ArrowUpRight, BookOpen, ChartNoAxesColumnIncreasing, Check, Clock,
  CreditCard, Layers, Mail, MonitorPlay, Plus,
} from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { AI_TEAM_SLUG, productTitle, type Product, type ProductTitle } from "@/content/products";
import { ProductSample, ProductFooter } from "./product-interactions";
import { BotDemo } from "./bot-demo";
import styles from "./product.module.css";

const icons = {
  monitor: MonitorPlay, layers: Layers, level: ChartNoAxesColumnIncreasing,
  payment: CreditCard, book: BookOpen, clock: Clock,
};

function Title({ text, emphasis }: ProductTitle) {
  return <>{text}{emphasis && <> <em>{emphasis}</em></>}</>;
}

function Offer({ product }: { product: Product }) {
  const { checkout, includes, announcedPriceInCents } = product.offer;
  const amount = checkout?.priceInCents ?? announcedPriceInCents;
  const name = productTitle(product.title);
  const email = "contato@apogee.community";
  const subject = encodeURIComponent(`Tenho interesse em ${name}`);
  const body = encodeURIComponent(`Olá, Apogee! Tenho interesse em “${name}”. Podem me avisar por e-mail quando as inscrições abrirem?`);
  return (
    <section id="oferta" className={styles.offer} aria-labelledby="offer-title">
      <div className={`${styles.wrap} ${styles.split}`}>
        <div>
          <p className={styles.kicker}><BrandMark /> Compra avulsa</p>
          <h2 id="offer-title"><Title {...product.title} /></h2>
          <ul>
            {includes.map(item => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}
          </ul>
        </div>
        <div className={styles.purchase}>
          {amount !== undefined && (
            <p className={styles.price}>
              {(amount / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </p>
          )}
          {checkout ? <>
            <p>Pagamento único, sem assinatura.</p>
            {product.slug === AI_TEAM_SLUG && <p>Use o e-mail da sua conta Apogee ou crie uma conta gratuita após a compra. Você terá acesso ao Capítulo 2 e aos recursos gratuitos da comunidade.</p>}
            <a className={styles.primary} href={checkout.url}>Comprar agora <ArrowUpRight aria-hidden="true" /></a>
          </> : <>
            <p><strong>{product.offer.interestTitle}</strong></p>
            <p>{product.offer.interestText}</p>
            <a className={styles.primary} href={`mailto:${email}?subject=${subject}&body=${body}`}>
              <Mail size={19} aria-hidden="true" /> {product.action}
            </a>
            <small>{email}</small>
          </>}
        </div>
      </div>
    </section>
  );
}

export function ProductSalesPage({ product }: { product: Product }) {
  const { title, about, sample } = product;
  const botTheme = product.theme === "bot";
  const demo = botTheme && product.demo?.team.length ? product.demo : null;
  const comma = product.description.indexOf(",");
  const aboutCopy = (
    <div>
      <p className={styles.copy}>{about.text}</p>
      <a className={styles.jump} href="#conteudo">Ver conteúdo <ArrowDown size={17} aria-hidden="true" /></a>
    </div>
  );
  return (
    <div className={botTheme ? `${styles.page} ${styles.bot}` : styles.page}>
      <header className={`${styles.header} ${styles.wrap}`}>
        <Link className={styles.logo} href="/" prefetch={false} aria-label="Apogee - início">
          <Image src="/brand/apogee-logo-white.svg" alt="" width={130} height={80} loading="eager" />
        </Link>
        <nav aria-label="Navegação do produto">
          {demo && <a href="#equipe">Equipe</a>}
          <a href="#sobre">{about.label}</a>
          <a href="#conteudo">Conteúdo</a>
          <a href="#duvidas">Dúvidas</a>
        </nav>
        <a href="#oferta" className={styles.headerAction}>
          {product.offer.checkout ? "Comprar agora" : "Avise-me"} <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </header>
      <main id="experiencia" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="product-name">
          {!botTheme && product.cover && <div className={styles.backdrop}>
            <Image src={product.cover} fill alt="" sizes="100vw" unoptimized fetchPriority="high" loading="eager" />
          </div>}
          <div className={styles.wrap}>
            <div className={styles.pitch}>
              <div className={styles.kicker}>
                {botTheme ? <><strong>{product.subject}</strong><span />{product.category}</> : <><BrandMark />{product.category}<span />{product.subject}</>}
              </div>
              <h1 id="product-name"><Title {...title} /></h1>
              <p>{botTheme && comma > 0
                ? <><strong>{product.description.slice(0, comma + 1)}</strong>{product.description.slice(comma + 1)}</>
                : product.description}</p>
              <div className={styles.actions}>
                <a href="#oferta" className={styles.primary}>{product.offer.checkout ? "Comprar agora" : product.action}<ArrowUpRight size={21} aria-hidden="true" /></a>
                {sample && <ProductSample key={product.slug} sample={sample} name={productTitle(title)} />}
              </div>
            </div>
            {demo && <BotDemo team={demo.team} references={product.references} />}
            <dl className={styles.facts}>
              {product.facts.map(({ icon, label, value }) => {
                const Icon = icons[icon];
                return <div key={label}>
                  <dt><Icon size={30} strokeWidth={1.45} aria-hidden="true" />{label}</dt>
                  <dd>{value}</dd>
                </div>;
              })}
            </dl>
          </div>
        </section>

        <section id="sobre" className={`${styles.wrap} ${styles.split} ${styles.about}`} aria-labelledby="about-title">
          <div>
            <p className={styles.kicker}><BrandMark /> {about.label}</p>
            <h2 id="about-title"><Title {...about.title} /></h2>
            {about.illustration && aboutCopy}
          </div>
          {about.illustration ? (
            <div className={styles.illustration}>
              <Image src={about.illustration} fill sizes="(max-width: 760px) 100vw, 46vw" alt={about.alt ?? ""} />
            </div>
          ) : aboutCopy}
        </section>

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
            {product.contents.map(({ title, items }, index) => (
              <details key={title}>
                <summary><span>{String(index + 1).padStart(2, "0")}</span>{title}<Plus size={21} aria-hidden="true" /></summary>
                <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
              </details>
            ))}
          </div>
        </section>

        <Offer product={product} />

        <section id="duvidas" className={`${styles.wrap} ${styles.split}`} aria-labelledby="faq-title">
          <h2 id="faq-title">Dúvidas <em>frequentes</em></h2>
          <div className={styles.accordion}>
            {product.faq.map(({ question, answer, link }) => (
              <details key={question}>
                <summary>{question}<Plus size={21} aria-hidden="true" /></summary>
                <p>
                  {answer}
                  {link && <> <a href={link.url} target="_blank" rel="noreferrer">{link.label}</a></>}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <ProductFooter />
    </div>
  );
}

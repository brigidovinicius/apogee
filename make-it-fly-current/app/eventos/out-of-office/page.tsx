import { safeJsonLd } from "@/lib/security/json-ld";
import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { OUT_OF_OFFICE_PHOTOS } from "@/lib/eventos/catalogo";
import { EditorialPageShell } from "@/components/site/editorial-page-shell";
import {
  ADDRESS, ART, END, LUMA_EMBED, LUMA_URL, MAP, PLACE, SCHEDULE, START, URL_EVENT, eventTiming,
} from "@/lib/eventos/out-of-office/event";
import styles from "./event.module.css";

export const dynamic = "force-dynamic";
const title = "Out of Office: End of Year Celebration";
const description = "18 de dezembro em Florianópolis. Workshop de agentes de IA, coworking com mentoria de Grok Bot e Sunset Party no Portofino Vino e Mar.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: URL_EVENT },
  openGraph: { title, description, url: URL_EVENT, images: [ART], locale: "pt_BR" },
  twitter: { card: "summary_large_image", title, description, images: [ART] },
};

const structured = {
  "@context": "https://schema.org", "@type": "Event", name: title, description,
  startDate: START, endDate: END, url: URL_EVENT, image: ART,
  location: { "@type": "Place", name: PLACE, address: ADDRESS },
  organizer: ["Apogee Community", PLACE].map(name => ({ "@type": "Organization", name })),
};

export default function OutOfOfficePage() {
  const { open, past } = eventTiming();
  return <EditorialPageShell current="out-of-office">
    <main id="experiencia" tabIndex={-1} className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(structured) }} />
      <div className={styles.layout}>
        <header className={styles.heading}>
          <h1 lang="en">Out <i>of</i> Office</h1>
          <nav aria-label="Out of Office">
            <a href="#programacao">Programação <ArrowDown size={16} aria-hidden /></a>
            <a href={LUMA_URL} target="_blank" rel="noopener noreferrer">
              Abrir no Luma <ArrowUpRight size={16} aria-hidden />
            </a>
          </nav>
        </header>

        <section id="inscricao" className={styles.tickets} tabIndex={-1} aria-label="Ingresso do workshop">
          {open ? (
            <iframe src={LUMA_EMBED} title="Out of Office · Ingresso do workshop no Luma"
              width="960" height="620" allow="fullscreen; payment" tabIndex={0} />
          ) : (
            <div className={styles.closed}>
              <Image src={ART} alt="Out of Office no Portofino ao pôr do sol" unoptimized width={320} height={320} />
              <div>
                <h2>{past ? "Evento encerrado" : "Vendas do workshop encerradas"}</h2>
                <p>{past ? "O encontro aconteceu em 18 de dezembro de 2026." : "Confira a programação do coworking e da Sunset Party."}</p>
                {past
                  ? <a data-ap-button="primary" href={OUT_OF_OFFICE_PHOTOS.href}>{OUT_OF_OFFICE_PHOTOS.label}</a>
                  : <a data-ap-button="primary" href="#programacao">Ver programação</a>}
              </div>
            </div>
          )}
        </section>

        <section className={styles.intro} aria-labelledby="sobre">
          <h2 id="sobre" lang="en">Building by day. <i>Dancing by sunset.</i></h2>
          <p>A Apogee e o Portofino celebram o fim do ano à beira-mar em Floripa.
            De manhã, você aprende a criar agentes de IA e conhece projetos da comunidade.
            À tarde, tem mentoria para configurar o Grok Bot e colocar seu projeto em prática.</p>
        </section>

        <div className={styles.details}>
          <section id="programacao" tabIndex={-1} aria-labelledby="programacao-titulo">
            <h2 id="programacao-titulo">Programação</h2>
            <p><time dateTime={START}>Sexta, 18 de dezembro de 2026</time> · 10h às <time dateTime={END}>22h</time></p>
            <ol>{SCHEDULE.map(([time, name]) => <li key={time}>
              <time dateTime={time.replace("h", ":").padEnd(5, "0")}>{time}</time>
              <span lang="en">{name}</span>
            </li>)}</ol>
          </section>

          <section aria-labelledby="participar">
            <h2 id="participar">Como participar</h2>
            <p><strong>Workshop.</strong> {open && "O pagamento aprovado por Pix ou cartão garante a vaga. "}
              O ingresso inclui créditos de IA da Space XSI e um mês grátis para testar a ferramenta.</p>
            <p><strong>Coworking.</strong> Aberto ao público à tarde, com check-in sujeito à disponibilidade de vagas.</p>
            <p><strong>Sunset Party.</strong> Entrada livre até as 17h. Das 16h às 18h, participantes têm 20% de desconto em todo o cardápio de comidas e bebidas.</p>
            <p><a href={MAP} target="_blank" rel="noopener noreferrer">{PLACE} <ArrowUpRight size={16} aria-hidden /></a>
              <br />{ADDRESS}</p>
          </section>
        </div>

        <footer className={styles.credits}>
          <p><strong>Realização</strong> Apogee Community e {PLACE}</p>
          <p><strong>Patrocínio</strong> KaizenLabs</p>
          <p><strong>Apoio</strong> Space XSI Community</p>
        </footer>
      </div>
    </main>
  </EditorialPageShell>;
}

import { WORKSHOP_MEDIA_PATH } from "@/lib/eventos/catalogo";
import { VOUCHER_PATH } from "@/lib/workshop-voucher/input";
import { EVENT_LIVE_PATH } from "@/lib/community/event-live";
import { voucherConfigured } from "@/lib/workshop-voucher/secrets";
import Image from "next/image";
import Link from "next/link";
import { Bell, CirclePlay, Mail, Users } from "lucide-react";
import { RECORDING_FAQ } from "@/content/community";
import { SiteFooter } from "@/components/site/site-footer";
import { CommunityJoinButton, FunnelFaq, FunnelHeader } from "./community-funnel";
import { RecordingCaptureForm } from "./recording-capture-form";
import styles from "./community-sales-page.module.css";

const workshopTitle = "Codex Community Workshop: Florianópolis";
const workshopUrl = "https://luma.com/praotcz3";
const workshopEmbedUrl = "https://luma.com/embed/event/evt-jWqDrNqr3QQDoBd/simple";

export function EventRecordingPage({ preview = false, registered = false }: { preview?: boolean; registered?: boolean }) {
  const watchHref = registered ? EVENT_LIVE_PATH : "#inscricao";
  const watchLabel = registered ? "Assistir à gravação" : "Inscrever-se para assistir";
  return <div className={styles.page} data-recording-page>
    <FunnelHeader page="recording" />
    <main id="experiencia" tabIndex={-1}>
      <section className={styles.recordingHero} aria-labelledby="recording-title">
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.recordingCopy}>
          <h1 id="recording-title">Codex Community <span>Workshop</span></h1>
          <p className={styles.recordingLead}>Como usar IA para pesquisar, escrever e organizar a rotina. Gravado no encontro da Apogee em Florianópolis.</p>
          <p className={styles.recordingAvailability}><CirclePlay size={18} aria-hidden="true" /> 1h09 de gravação · acesso gratuito após a inscrição.</p>
          <div className={styles.eventOptions} role="group" aria-label="Gravação e workshop presencial">
            <Link data-ap-button="primary" className={styles.primary} href={watchHref} prefetch={false} data-behavior-action="event_online_selected">{watchLabel}</Link>
            <Link data-ap-button="secondary" className={styles.secondary} href="#workshop-florianopolis" data-behavior-action="event_workshop_selected">Lista de espera presencial</Link>
          </div>
          <div className={styles.recordingArtwork} aria-hidden="true"><Image src="/brand/apogee-star.svg" alt="" width={703} height={870} /></div>
        </div>
        <div id="inscricao" className={styles.captureCard} tabIndex={-1}>
          {registered ? <div className={styles.captureForm}>
            <p className={styles.eyebrow}>Codex Community · acesso gratuito</p>
            <h2>Inscrição registrada.</h2>
            <p className={styles.formLead}>A gravação está disponível neste navegador.</p>
            <Link data-ap-button="primary" className={styles.primary} href={EVENT_LIVE_PATH} prefetch={false}>Assistir à gravação</Link>
          </div> : <RecordingCaptureForm preview={preview} successHref={EVENT_LIVE_PATH} />}
        </div>
      </section>
      <section id="workshop-florianopolis" tabIndex={-1} className={`${styles.section} ${styles.workshopSection}`} aria-labelledby="workshop-title">
        <div>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>Workshop presencial</p>
            <h2 id="workshop-title">{workshopTitle}</h2>
            <p><time dateTime="2026-11-21T18:00:00-03:00">21 de novembro de 2026, às 18h</time> · Florianópolis, SC · Participação gratuita</p>
            <p>Entrar na lista de espera do Luma não garante vaga.</p>
          </div>
          <a data-ap-button="primary" className={`${styles.primary} ${styles.workshopOnline}`} href={watchHref}>
            {watchLabel}
          </a>
          {!preview && <p><a href={WORKSHOP_MEDIA_PATH} data-ap-button="secondary" className={styles.subtleLink}>Ver fotos e vídeos do workshop</a></p>}
          {voucherConfigured() && <p>
            <Link href={VOUCHER_PATH} prefetch={false} data-ap-button="secondary" className={styles.subtleLink}>
              Acessar meu voucher na Apogee
            </Link>
          </p>}
        </div>
        <div className={styles.workshopRegistration}>
          <iframe
            className={styles.workshopEmbed}
            src={workshopEmbedUrl}
            title={`Lista de espera no Luma para ${workshopTitle}`}
            width={600}
            height={450}
            loading="lazy"
          />
          <a data-ap-button="secondary" className={styles.subtleLink} href={workshopUrl} data-behavior-action="event_luma_opened">
            Abrir lista de espera no Luma
          </a>
        </div>
      </section>
      <section id="como-funciona" className={styles.section} aria-labelledby="recording-steps-title"><div className={styles.sectionHeading}><p className={styles.eyebrow}>O que você vai aprender</p><h2 id="recording-steps-title">Conhecimento para colocar<br />em prática.</h2></div>
        <ol className={styles.recordingSteps}>
          <li><Mail size={26} strokeWidth={1.3} aria-hidden="true" /><h3>Pesquise e escreva melhor.</h3><p>Organize informações e desenvolva ideias com IA.</p></li>
          <li><Bell size={26} strokeWidth={1.3} aria-hidden="true" /><h3>Organize sua rotina.</h3><p>Simplifique tarefas do trabalho e da vida pessoal.</p></li>
          <li><Users size={26} strokeWidth={1.3} aria-hidden="true" /><h3>Encontre por onde começar.</h3><p>Identifique tarefas em que a IA pode ajudar.</p></li>
        </ol>
      </section>
      <section className={[styles.section, styles.recordingCommunity].join(" ")} aria-labelledby="recording-community-title"><div><p className={styles.eyebrow}>Comunidade Apogee</p><h2 id="recording-community-title">Mais ideias.<br />Mais conexões.</h2><p>A inscrição no evento é independente da sua conta na Apogee.</p></div><div className={styles.communityActions}><CommunityJoinButton preview={preview} /><Link data-ap-button="secondary" className={styles.subtleLink} href="/comunidade#planos" prefetch={false}>Conhecer a assinatura</Link></div></section>
      <FunnelFaq id="duvidas" title="Sobre o evento." items={RECORDING_FAQ} />
    </main><SiteFooter description="Conhecimento, oportunidades e gente para colocar ideias em movimento." />
  </div>;
}

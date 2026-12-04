import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { FirstDeployGuide } from "./first-deploy-guide";
import styles from "./guide.module.css";

export function FirstDeployMaterial({ backHref, children }: { backHref: string; children: ReactNode }) {
  return <div className={styles.guide}>
    <Link className={styles.back} href={backHref}>Voltar à atividade</Link>
    <header className={styles.hero}>
      <Image src="/brand/apogee-logo-white.svg" alt="Apogee" width={1595} height={986} sizes="120px" />
      <h1 className={styles.heroTitle}>{FIRST_DEPLOY_GUIDE.title}</h1>
      <p>Comece um projeto web ou adapte o que já existe. Escolha uma infraestrutura que caiba no orçamento e preserve seu controle sobre código, domínio e dados.</p>
    </header>
    <FirstDeployGuide />
    <footer className={styles.footer}>
      <p>O checklist fica neste navegador. Copie ou baixe o resumo antes de fechar a página.</p>
      {children}
    </footer>
  </div>;
}

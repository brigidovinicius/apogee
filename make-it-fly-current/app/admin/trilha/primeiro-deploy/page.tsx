import Image from "next/image";
import Link from "next/link";
import { FIRST_DEPLOY_GUIDE } from "@/lib/deliverables/first-deploy-guide";
import { requireAdmin } from "@/lib/members/dal";
import { FirstDeployGuide } from "./first-deploy-guide";
import styles from "./guide.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: FIRST_DEPLOY_GUIDE.title, robots: { index: false, follow: false } };

export default async function FirstDeployPage() {
  await requireAdmin(FIRST_DEPLOY_GUIDE.href);

  return (
    <div className={styles.guide}>
      <Link className={styles.back} href={`/admin/trilha#atividade-${FIRST_DEPLOY_GUIDE.activityId}`}>Voltar à atividade</Link>
      <header className={styles.hero}>
        <Image src="/brand/apogee-logo-white.svg" alt="Apogee" width={1595} height={986} sizes="120px" />
        <h1 className={styles.heroTitle}>{FIRST_DEPLOY_GUIDE.title}</h1>
        <p>Comece um projeto web ou adapte o que já existe. Escolha uma infraestrutura que caiba no orçamento e preserve seu controle sobre código, domínio e dados.</p>
      </header>
      <FirstDeployGuide />
      <footer className={styles.footer}>
        <p>O checklist fica neste navegador. Copie ou baixe o resumo antes de fechar a página.</p>
        <p>Esta é uma prévia da Trilha. Quando a atividade estiver disponível aos membros, a conclusão será registrada na Apogee.</p>
      </footer>
    </div>
  );
}

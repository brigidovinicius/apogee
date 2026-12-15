import "server-only";
import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MemberWorkspace } from "@/components/members/member-workspace";
import styles from "@/components/members/members.module.css";
import { courseAccess, COURSE_PATH, COURSE_SLUG } from "@/lib/billing/course-store";
import { requireSignedInMember } from "@/lib/members/dal";
import { localCourseLesson } from "@/lib/billing/course-material";
import lesson from "./course.module.css";
import { CoursePlayer } from "./player";
import { library } from "@/lib/courses/library";
import { CourseVerification } from "./course-verification";

const setupBot = "https://x.ai/bot/3PfrUkn-FSAQHLWGd2S5X";
const files = `/api/members/courses/${COURSE_SLUG}`;
const title = "Sua equipe de funcionários IA";
export const metadata: Metadata = { title };
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function CoursePage({ params, searchParams }: Props) {
  if ((await params).slug !== COURSE_SLUG) notFound();
  const member = await requireSignedInMember(COURSE_PATH, { allowRadarSetup: true });
  const admin = member.role === "admin";
  const access = admin ? "granted" : await courseAccess(member.id).catch(() => "unavailable" as const);
  if (access === "inactive") notFound();
  const lessons = access === "granted"
    ? await library().then(data => data.lessons.filter(item => admin || item.ready)).catch(() => null)
    : [];

  return (
    <MemberWorkspace member={member} showProfilePrompt={false}>
      <div className={styles.container}>
        <header>
          <p className={lesson.details}>Curso avulso · Grok Bot</p>
          <h1 className={styles.title}>{title}</h1>
        </header>
        <section className={`${styles.panel} ${styles.authPanel}`}>
          {access === "granted" ? (
            <>
              <h2 className={styles.panelTitle}>{admin ? "Prévia do administrador" : "Seu acesso está liberado"}</h2>
              <div className={lesson.setup}>
                <div>
                  <h3>Configure sua equipe</h3>
                  <p>Conte sua rotina ao Big Boss, o bot do Método Rosa, e escolha a primeira tarefa para delegar.</p>
                </div>
                <a data-ap-button={lessons?.length ? "secondary" : "primary"} href={setupBot}
                  target="_blank" rel="noopener noreferrer">
                  Abrir Big Boss <ArrowUpRight size={16} aria-hidden="true" />
                  <span className="sr-only">em nova aba</span>
                </a>
              </div>
              {!lessons ? <p>Não foi possível carregar as aulas. Atualize a página ou fale com o suporte.</p> :
                lessons.length ? <CoursePlayer lessons={lessons} base={files} admin={admin} /> :
                localCourseLesson() ? (
                <div className={lesson.lesson}>
                  <h3>Aula de teste · Organize a caixa de entrada</h3>
                  <p>Use a planilha fictícia para separar os pedidos que precisam de resposta hoje.</p>
                  <video controls muted playsInline preload="metadata" aria-label="Vídeo de teste sem áudio" src={`${files}/aula.mp4`} />
                  <div className={lesson.files}>
                    <a href={`${files}/roteiro.txt`} data-ap-button="secondary" download>Baixar roteiro</a>
                    <a href={`${files}/exercicio.csv`} data-ap-button="secondary" download>Baixar planilha</a>
                  </div>
                </div>
              ) : <p>As aulas estão em preparação. Quando estiverem disponíveis, você poderá acessá-las nesta página.</p>}
            </>
          ) : access === "verify" ? (
            <>
              <h2 className={styles.panelTitle}>Confirme seu e-mail</h2>
              <p>{(await searchParams).error
                ? "O link de confirmação é inválido ou expirou. Peça um novo e-mail para continuar."
                : "Para consultar seu acesso, confirme o e-mail desta conta pelo link da Apogee. Se já comprou o curso, use o mesmo e-mail do pagamento."}</p>
              <CourseVerification next={COURSE_PATH} />
            </>
          ) : (
            <>
              <h2 className={styles.panelTitle}>{access === "missing"
                ? "Não encontramos uma compra ativa nesta conta"
                : "Não foi possível consultar seu acesso"}</h2>
              <p>{access === "missing"
                ? "Entre com o mesmo e-mail que usou no pagamento. Se acabou de comprar, aguarde a confirmação e verifique de novo."
                : "Tente novamente em alguns instantes. Se já pagou, não repita a compra."}</p>
              <a href={COURSE_PATH}>Verificar meu acesso</a>
            </>
          )}
        </section>
        <p className={lesson.support}>Precisa de ajuda? <Link href="/membros/suporte">Fale com o suporte da Apogee</Link></p>
      </div>
    </MemberWorkspace>
  );
}

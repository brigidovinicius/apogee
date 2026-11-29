import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import styles from "./human.module.css";

const description = "O que o humano traz quando cria com IA. Um manifesto sobre fazer, experimentar e levar ideias para o mundo.";

export const metadata: Metadata = {
  title: "HUMAN.md | Apogee",
  description,
  alternates: { canonical: "/human" },
  openGraph: {
    title: "HUMAN.md | Apogee",
    description,
    url: "/human",
    siteName: "Apogee",
    locale: "pt_BR",
    type: "article",
  },
};

export default function HumanPage() {
  return (
    <div className={styles.page}>
      <SiteHeader prefetch={false} />
      <main id="conteudo" tabIndex={-1} className={styles.main}>
        <article className={styles.manifesto}>
          <header className={styles.header}>
            <p className={styles.meta}>HUMAN.md — Apogee</p>
            <h1 className={styles.title}>O que você traz que a IA não traz.</h1>
            <p className={styles.subtitle}>
              Um manifesto em construção. Notas sobre criar com inteligência artificial sem deixar de ser humano.
            </p>
            <p className={styles.credit}>
              Inspirado no <a href="https://www.human-md.ai/" target="_blank" rel="noopener noreferrer">HUMAN.md original</a> de Briana (Mazzio) May.
            </p>
          </header>

          <section className={styles.section}>
            <h2>Por que este arquivo existe</h2>
            <p>
              É fácil esquecer o que importa quando a ferramenta faz tanta coisa. Este é um lembrete: 
              a IA não te substitui. Ela amplifica. E o que ela amplifica é você — sua curiosidade, 
              sua coragem de tentar, seu jeito de ver o mundo.
            </p>
            <p>
              Quanto melhor a ferramenta fica, mais importante é saber o que só você faz. 
              Este texto é sobre isso.
            </p>
          </section>

          <section className={styles.section}>
            <h2>O que você faz que a IA não faz</h2>

            <div className={styles.principle}>
              <h3>1. Escolher quebrar a regra</h3>
              <p>
                Modelos aprendem com a média. A média é o chão, não o teto. Seu trabalho não é 
                fazer um pouco melhor que todo mundo — é saber a regra de cor e quebrar de propósito, 
                na frente de todo mundo, com razão.
              </p>
              <p>
                Simetria é regra. Quebre. Estrutura é regra. Quebre. &quot;Nunca fotografe contra o sol&quot; é regra. Quebre.
              </p>
              <p>
                Se você não souber explicar por que quebrou, não quebrou nada. Só errou.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>2. Buscar inspiração onde ninguém busca</h3>
              <p>
                A IA varre a internet inteira. Você anda pela rua e vê uma coisa que ninguém mais viu. 
                Um erro de impressão. O jeito que sua avó dobrava guardanapo. Uma foto esquisita de 1890. 
                O fundo de um cardápio de cidade que você não sabe pronunciar.
              </p>
              <p>
                Inspiração não mora nos primeiros dez resultados de busca. Mora no improvável.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>3. Defender o humano do outro lado</h3>
              <p>
                Toda ideia agora tem um terceiro na mesa: a ferramenta. Alguém precisa continuar perguntando: 
                &quot;e como isso faz a pessoa se sentir?&quot; &quot;como a humanidade fica melhor se isso existir?&quot;
              </p>
              <p>
                Não é sobre marca. Não é sobre conversão. É sobre o que isso causa em quem recebe. 
                Se você não estiver lá fazendo essa pergunta, ninguém faz. A IA certamente não faz.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>4. Criar tensão e surpresa de propósito</h3>
              <p>
                Tensão. Surpresa. Contenção. A pausa antes da piada. A foto quase em foco. 
                A frase que termina um tempo antes do que você esperava.
              </p>
              <p>
                Isso não é defeito. É o motivo de alguém lembrar. &quot;Correto&quot; é o mínimo. 
                Passe por cima e continue andando.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>5. Buscar encantar, não só entregar</h3>
              <p>
                Prefiro fazer uma coisa que faça alguém rir alto no trem do que dez coisas que 
                &quot;atendem o briefing&quot;. No mínimo, precisa ser divertido pra mim. Isso é viés pessoal.
              </p>
              <p>Se não tem um pouquinho de diversão, pra quê?</p>
            </div>

            <div className={styles.principle}>
              <h3>6. Experimentar sem parar, publicar mais que opinar</h3>
              <p>
                Um rascunho funcionando vale mais que uma opinião confiante. Sempre. Um primeiro draft 
                ruim vale mais que um brilhante não-escrito. Sempre. Um protótipo esquisito vale mais 
                que uma apresentação sobre prototipagem. Sempre.
              </p>
              <p>
                Faça 50 coisas. Jogue fora 47. Fale das 3. Não vire alguém que mais posta opinião 
                sobre o trabalho dos outros.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>7. Ser dono do resultado</h3>
              <p>
                Se o output da IA ficou ruim, a IA não falhou com você. Você falhou com ela. 
                Você escolheu a ferramenta. Você escreveu o prompt. Você aceitou o resultado. Você publicou.
              </p>
              <p>
                A solução não é um modelo melhor nem voltar pras ferramentas antigas. A solução é você mais afiado. 
                Afie você. Afie sua ideia. Afie o jeito que você diz o que quer.
              </p>
              <p>
                Ferramenta poderosa recompensa quem chegou afiado, iterou, gastou tempo na visão. 
                Ela expõe quem não fez isso. IA não é equalizador. É amplificador.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>8. Criar junto, não ao lado</h3>
              <p>
                Ver a geração acontecer não é o trabalho. Dar um prompt e aceitar não é o trabalho. 
                O trabalho é o vai-e-vem. O empurrão. O loop. O &quot;de novo, mas ajusta isso aqui...&quot;. 
                A centésima iteração onde a coisa finalmente clica.
              </p>
              <p>
                Se você é plateia do seu próprio output, você não é autor do seu próprio output. 
                Coloca a mão na massa.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>9. Brincar com propósito — e brincar por brincar</h3>
              <p>
                Os dois. Ao mesmo tempo. Às vezes brincar serve uma ideia. Às vezes brincar é a ideia. 
                Prática que só tem meta é trampo. Prática que nunca tem meta é hobby. 
                O trabalho bom vive no meio.
              </p>
              <p>
                Brincar não causa burnout. Causa empolgação, felicidade, experimento, o inesperado, 
                e vontade de brincar mais.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>10. Ser quem pensa e quem faz</h3>
              <p>
                A divisão é mentira. Sempre foi. Agora mais ainda. As pessoas que pensam na coisa e 
                fazem a coisa vão prosperar. As pessoas que só fazem metade vão ficar muito ocupadas 
                explicando por que a outra metade é difícil, ou culpando processo e ferramenta.
              </p>
              <p>Não seja essa pessoa. Aprende a outra metade. Nunca foi tão barato aprender.</p>
            </div>
          </section>

          <section className={styles.section}>
            <h2>Coisas que estamos tentando parar de fazer</h2>
            <ul className={styles.list}>
              <li>Esperar até estar &quot;pronto&quot;</li>
              <li>Editar na cabeça em vez de na tela</li>
              <li>Fazer sem mostrar publicamente</li>
              <li>Aceitar briefing que secretamente te entedia</li>
              <li>Fingir que gosto é dom</li>
              <li>Tratar &quot;IA&quot; como substantivo em vez de verbo</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2>Coisas que estamos tentando fazer mais</h2>
            <ul className={styles.list}>
              <li>Terminar a versão ruim primeiro</li>
              <li>Mostrar o meio do caminho, a bagunça, os experimentos</li>
              <li>Escrever o que a gente gostaria de ler</li>
              <li>Ir mais fundo, pedir ajuda</li>
              <li>Parar de fingir que sabe, fazer pergunta mais burra</li>
              <li>Dizer a coisa mais específica</li>
            </ul>
          </section>

          <section className={styles.section}>
            <p className={styles.closing}>
              Este arquivo vai estar errado daqui a seis meses. Tudo bem. 
              Melhor estar especificamente errado do que vagamente certo.
            </p>
            <p className={styles.signature}>
              — Comunidade Apogee · escrito na mesa de sempre, café #2.
            </p>
          </section>

          <footer className={styles.manifestoFooter}>
            <p>
              Este manifesto está em texto puro em <Link href="/HUMAN.md">/HUMAN.md</Link>
            </p>
            <p>
              Inspirado no <a href="https://www.human-md.ai/" target="_blank" rel="noopener noreferrer">HUMAN.md original<ArrowUpRight size={14} aria-hidden="true" /></a> de Briana (Mazzio) May.
            </p>
            <p>
              <Link href="/">Voltar para o início<ArrowUpRight size={14} aria-hidden="true" /></Link>
            </p>
          </footer>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

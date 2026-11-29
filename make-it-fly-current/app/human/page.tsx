import type { Metadata } from "next";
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
            <p className={styles.meta}>HUMAN.md &mdash; Apogee</p>
            <h1 className={styles.title}>Criar com IA sem deixar de ser humano.</h1>
            <p className={styles.subtitle}>
              Um manifesto em construção para a comunidade brasileira de builders que usa inteligência artificial para tirar ideias do papel.
            </p>
            <p className={styles.credit}>
              Inspirado no <a href="https://www.human-md.ai/" target="_blank" rel="noopener noreferrer">HUMAN.md original</a> de Briana (Mazzio) May.
            </p>
          </header>

          <section className={styles.section}>
            <h2>Por que este manifesto existe</h2>
            <p>
              Quando a ferramenta é capaz de fazer tanto, fica fácil esquecer o que só você traz.
              A IA não substitui builder, ela amplifica. E o que ela amplifica depende de quem está criando:
              sua visão, sua ousadia de experimentar, o jeito que você vê o problema.
            </p>
            <p>
              Quanto mais poderosa a ferramenta, mais importante é saber o que faz de você insubstituível.
              Este é um lembrete sobre isso.
            </p>
          </section>

          <section className={styles.section}>
            <h2>O que faz você insubstituível</h2>

            <div className={styles.principle}>
              <h3>1. Ter uma opinião e defendê-la</h3>
              <p>
                IA aprende com consenso. Você traz dissenso, ponto de vista, posição. Modelos geram o
                provável. Você escolhe o interessante, o provocador, o que ninguém fez ainda porque
                parecia impossível ou errado.
              </p>
              <p>
                Dizer &quot;não concordo&quot; e explicar por quê. Propor o caminho diferente. Isso não sai de modelo.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>2. Encontrar inspiração fora da tela</h3>
              <p>
                Modelo varre internet. Você anda pela cidade e vê cartaz rasgado, conversa com gente
                diferente, assiste filme obscuro, visita lugar que ninguém conhece. Referências que a IA
                nunca vai conectar porque ela não esteve lá.
              </p>
              <p>
                O inesperado vem de onde modelo não alcança.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>3. Perguntar se isso é bom para quem usa</h3>
              <p>
                Toda decisão agora tem a IA na mesa. Alguém precisa continuar perguntando: isso resolve
                o problema certo? Como a pessoa do outro lado vai se sentir? Estamos criando algo útil
                ou só possível?
              </p>
              <p>
                Defender o humano que vai receber o que você está fazendo. IA não faz essa pergunta sozinha.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>4. Criar tensão e beleza de propósito</h3>
              <p>
                Ritmo. Silêncio. Assimetria. O detalhe fora do lugar que chama atenção. A frase que
                termina antes do esperado. Interface que surpreende em vez de só funcionar.
              </p>
              <p>
                Não é defeito, é decisão. É o que faz alguém parar e reparar.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>5. Buscar encantar, não só resolver</h3>
              <p>
                Entregar funcionando é o básico. Fazer alguém sorrir quando usa, sentir que valeu a pena,
                querer mostrar para outros: isso é outro nível. É diferença entre ferramenta e experiência.
              </p>
              <p>
                Se não tem um pouco de alma, para que fazer?
              </p>
            </div>

            <div className={styles.principle}>
              <h3>6. Publicar em vez de opinar</h3>
              <p>
                Rascunho publicado vale mais que opinião sobre o que seria bom fazer. Sempre. Protótipo
                ruim que existe vale mais que ideia brilhante que ficou no papel. Sempre.
              </p>
              <p>
                Faça dez versões. Jogue sete fora. Publique três. Aprenda com todas. Não seja a pessoa
                que só comenta o trabalho dos outros.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>7. Assumir o resultado</h3>
              <p>
                Se o output ficou ruim, o problema não foi da IA. Foi seu. Você escolheu a ferramenta,
                escreveu o prompt, aceitou o resultado, publicou. Responsabilidade é sua.
              </p>
              <p>
                Ferramenta poderosa amplifica quem está afiado. Expõe quem não está. Não culpe modelo,
                afie você: sua visão, sua forma de comunicar, sua capacidade de iterar até ficar bom.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>8. Trabalhar junto com a máquina</h3>
              <p>
                Ver IA gerar não é trabalho. Dar um prompt e aceitar o primeiro resultado não é trabalho.
                Trabalho é loop: gerar, avaliar, ajustar, refazer. De novo. E de novo. Até a décima quinta
                tentativa onde finalmente clica.
              </p>
              <p>
                Se você é plateia do seu próprio output, não é autor. Coloque a mão na massa.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>9. Experimentar com propósito e sem propósito</h3>
              <p>
                Precisa dos dois. Às vezes você experimenta para resolver algo específico. Às vezes
                experimenta só para ver o que acontece. Prática que só tem meta vira obrigação. Prática
                que nunca tem meta fica dispersa.
              </p>
              <p>
                O bom trabalho acontece entre os dois. Brincar não causa burnout, causa descoberta.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>10. Ser quem pensa e quem executa</h3>
              <p>
                Separar estratégia de execução era mentira. Hoje, impossível. Quem consegue pensar no que
                fazer e fazer acontecer vai prosperar. Quem só faz metade vai ficar explicando por que a
                outra metade é difícil.
              </p>
              <p>
                Aprenda a metade que falta. Nunca foi tão acessível aprender qualquer coisa.
              </p>
            </div>
          </section>

          <section className={styles.section}>
            <h2>O que a Apogee está tentando parar de fazer</h2>
            <ul className={styles.list}>
              <li>Esperar tudo estar perfeito antes de publicar</li>
              <li>Planejar demais antes de começar a fazer</li>
              <li>Criar sozinho quando poderia criar junto</li>
              <li>Aceitar projeto que não empolga ninguém</li>
              <li>Tratar gosto como talento inato em vez de prática</li>
              <li>Usar IA como desculpa para não aprender o básico</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2>O que a Apogee está tentando fazer mais</h2>
            <ul className={styles.list}>
              <li>Terminar a versão 0.1 antes de planejar a 2.0</li>
              <li>Mostrar o processo, não só o resultado final</li>
              <li>Publicar a ideia enquanto ainda está quente</li>
              <li>Pedir feedback cedo, quando ainda dá para mudar tudo</li>
              <li>Fazer perguntas que parecem óbvias mas ninguém fez</li>
              <li>Dizer a versão específica em vez da vaga</li>
            </ul>
          </section>

          <section className={styles.section}>
            <p className={styles.closing}>
              Este manifesto vai estar desatualizado em seis meses. Tudo bem. Preferimos estar
              especificamente errados hoje do que vagamente certos para sempre.
            </p>
            <p className={styles.signature}>
              &mdash; Comunidade Apogee · builders brasileiros que criam com IA
            </p>
          </section>

          <footer className={styles.manifestoFooter}>
            <p>
              Este manifesto está em texto puro em <a href="/HUMAN.md">/HUMAN.md</a>
            </p>
            <p>
              Inspirado no <a href="https://www.human-md.ai/" target="_blank" rel="noopener noreferrer">HUMAN.md original<ArrowUpRight size={14} aria-hidden="true" /></a> de Briana (Mazzio) May.
            </p>
          </footer>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

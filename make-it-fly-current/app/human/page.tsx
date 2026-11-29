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
            <p className={styles.meta}>HUMAN.md | Apogee</p>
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
              <h3>3. Perguntar o que serve para quem vai usar</h3>
              <p>
                Toda escolha agora inclui IA na conversa. Alguém precisa continuar fazendo perguntas
                básicas: estamos resolvendo o problema certo? Quem realmente precisa disso? Como
                essa pessoa vai se sentir ao usar?
              </p>
              <p>
                Na Apogee, quando alguém testa uma ferramenta nova no Radar, a primeira pergunta não
                é se funciona. É se ajuda. Defender quem está do outro lado é trabalho humano.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>4. Criar com intenção estética</h3>
              <p>
                Ritmo. Pausa. Assimetria intencional. O detalhe fora do lugar que faz você parar.
                A frase mais curta que o esperado. Interface que não só funciona, mas tem presença.
              </p>
              <p>
                Essas escolhas não são acidentes técnicos. São decisões de design. É o que separa
                ferramenta útil de experiência memorável.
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
              <h3>6. Publicar projetos imperfeitos</h3>
              <p>
                Nos encontros Make It Fly, todo mundo chega com ideias. Quem sai com algo no ar ganha.
                Não importa se está completo, se tem bug, se falta funcionalidade. Importa que existe
                e outras pessoas podem ver.
              </p>
              <p>
                Primeira versão na internet ensina mais que cem horas planejando a versão perfeita
                que nunca sai do editor. Publique cedo. Publique feio. Aprenda rápido.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>7. Ser responsável pelo que você publica</h3>
              <p>
                Quando o resultado decepciona, olhe para suas escolhas primeiro. Você decidiu usar
                aquela ferramenta. Você escreveu aquele prompt. Você aprovou aquele output. Você
                colocou no ar.
              </p>
              <p>
                Ferramenta boa recompensa quem trabalhou a ideia antes de gerar. IA não nivela campo,
                ela aumenta distância: potencializa quem chegou preparado, evidencia quem não chegou.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>8. Iterar junto com a máquina</h3>
              <p>
                Assistir IA gerar não conta como trabalho. Aceitar primeira resposta também não.
                O trabalho real é ciclo: gerar, olhar, ajustar, tentar diferente. Repetir até
                aparecer algo que você não conseguiria sozinho mas reconhece como seu.
              </p>
              <p>
                Membro da Apogee contou que levou 40 tentativas para gerar logo que funcionava.
                Versão 41 ficou perfeita. Se tivesse parado na 3, teria desistido da ferramenta
                e culpado a IA. Autoria está no loop, não no prompt.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>9. Experimentar sem pressão por resultado</h3>
              <p>
                Precisa dos dois: horas testando porque quer resolver problema específico, e horas
                testando só para ver o que acontece. Se tudo que você faz tem meta de entrega,
                vira estresse. Se nada tem propósito, não sai do lugar.
              </p>
              <p>
                Radar da Apogee tem oportunidades sérias e tem desafios só por diversão. Os dois
                importam. Explorar sem destino certo é onde você encontra coisa que não sabia que
                existia.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>10. Dominar estratégia e execução</h3>
              <p>
                Dividir quem pensa de quem faz nunca funcionou de verdade. Hoje é inviável.
                Quem sabe o que precisa acontecer e como fazer acontecer vai crescer. Quem só
                tem uma ponta vai ficar defendendo por que a outra é complicada.
              </p>
              <p>
                Na comunidade, builder que sobe pro palco no evento mostra tela rodando, não slide
                de conceito. Ferramenta baixou barreira: você consegue aprender qualquer coisa agora.
                Escolha aprender tudo.
              </p>
            </div>
          </section>

          <section className={styles.section}>
            <h2>Como a Apogee está mudando</h2>
            <p>
              A gente está tentando transformar certas práticas. Algumas coisas para parar de fazer:
            </p>
            <ul className={styles.list}>
              <li>Esperar tudo estar perfeito antes de mostrar para alguém</li>
              <li>Planejar demais em vez de prototipar rápido</li>
              <li>Trabalhar sozinho quando outras pessoas trariam mais</li>
              <li>Aceitar projeto que não empolga ninguém do time</li>
              <li>Tratar gosto como dom inato em vez de habilidade treinável</li>
              <li>Usar IA como desculpa para não aprender fundamento</li>
            </ul>

            <p style={{ marginTop: '2rem' }}>
              E algumas para fazer mais:
            </p>
            <ul className={styles.list}>
              <li>Terminar versão 0.1 funcional antes de imaginar a 2.0</li>
              <li>Documentar o processo, não só mostrar resultado polido</li>
              <li>Publicar ideia quando ainda está fresca</li>
              <li>Pedir opinião cedo, enquanto dá para mudar direção</li>
              <li>Fazer pergunta que parece óbvia mas ninguém perguntou</li>
              <li>Falar versão específica em vez de ficar no vago</li>
            </ul>
          </section>

          <section className={styles.section}>
            <p className={styles.closing}>
              A Apogee vai mudar de ideia sobre metade dessas coisas nos próximos meses. Tudo bem.
              Manifesto não é contrato, é conversa em andamento.
            </p>
            <p className={styles.signature}>
              Comunidade Apogee · builders brasileiros que criam com IA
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

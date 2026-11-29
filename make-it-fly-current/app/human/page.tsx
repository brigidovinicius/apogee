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
                O modelo varre a internet. Você anda pela cidade e vê cartaz rasgado, conversa com gente
                diferente, assiste filme obscuro, visita lugar que ninguém conhece. Referências que a IA
                nunca vai conectar porque ela não esteve lá.
              </p>
              <p>
                O inesperado vem de onde o modelo não alcança.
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
                Quando você encontrar uma oportunidade no Radar, pergunte se ela resolve seu problema
                ou só parece interessante. Defender quem está do outro lado é trabalho humano.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>4. Escolher a forma que carrega significado</h3>
              <p>
                Cada escolha visual e textual comunica algo. Cor, espaçamento, ritmo da frase.
                O que você deixa de fora importa tanto quanto o que você inclui.
              </p>
              <p>
                A interface que funciona é ponto de partida. A interface que tem presença é outra conversa.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>5. Surpreender quem vê o resultado</h3>
              <p>
                Funcional cumpre meta. Memorável cria conversa. Quando você adiciona detalhe inesperado,
                contraste que ninguém pediu, ritmo que faz pausar: isso vira experiência que vale revisitar.
              </p>
              <p>
                Projeto sem personalidade compete em prazo e preço. Projeto com presença compete sozinho.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>6. Publicar projetos imperfeitos</h3>
              <p>
                A primeira versão na internet ensina mais que cem horas planejando a versão perfeita
                que nunca sai do editor. Publique cedo. Publique feio. Aprenda rápido.
              </p>
              <p>
                Não importa se está completo, se tem bug, se falta funcionalidade. Importa que existe
                e outras pessoas podem ver, testar e dar feedback real.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>7. Revisar antes de publicar</h3>
              <p>
                O modelo gera texto, código, imagem. Você decide se aquilo serve para quem vai usar ou ler.
                Revisar é trabalho seu: conferir que funciona, que faz sentido, que não tem informação errada.
              </p>
              <p>
                Quando você usa IA no processo, diga isso. Quando erro aparece depois de publicar, corrija rápido
                e explique o que aconteceu. Responsabilidade não some porque ferramenta ajudou.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>8. Tratar modelo como parceiro de rascunho</h3>
              <p>
                O modelo traz velocidade e ponto de partida. Você traz contexto que ele não tem: quem vai ler,
                que tom funciona, o que já foi tentado antes, onde fica o limite entre útil e genérico.
              </p>
              <p>
                Primeira versão gerada serve como rascunho. Sua contribuição vem depois: ajustar, reorganizar,
                cortar o que não presta, adicionar o que falta. Decisão final é sua, não da máquina.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>9. Testar ferramenta antes de precisar dela</h3>
              <p>
                Quando o projeto tem urgência não é hora de aprender ferramenta nova. O momento certo de explorar
                é quando você ainda não sabe por quê. Teste porque a curiosidade trouxe você, não porque o deadline obriga.
              </p>
              <p>
                Testar ferramentas novas serve para isso: descobrir recursos enquanto ainda dá tempo de dominar.
                Conhecer as possibilidades antes de enfrentar o problema faz a diferença entre improvisar e escolher.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>10. Desenhar e construir</h3>
              <p>
                Separar quem idealiza de quem executa cria lacuna onde projeto morre. Ideia sem execução
                fica bonita em slide. Execução sem visão entrega coisa que ninguém pediu.
              </p>
              <p>
                Na Apogee, builder é quem faz as duas coisas. Você pensa no que precisa existir e depois
                constrói até funcionar. Ferramenta baixou barreira entre pensar e fazer: aproveite.
              </p>
            </div>
          </section>

          <section className={styles.section}>
            <h2>O que a Apogee está construindo</h2>
            <p>
              A gente está mudando algumas práticas na comunidade:
            </p>
            <ul className={styles.list}>
              <li>Substituir debate longo sobre o que fazer por protótipo que mostra</li>
              <li>Publicar versão que funciona em vez de esperar versão completa</li>
              <li>Compartilhar projeto enquanto está em andamento</li>
              <li>Buscar feedback de quem vai usar, não só de quem construiu</li>
              <li>Testar ideia com gente real antes de investir meses</li>
              <li>Tratar conta gratuita como caminho viável, não limitação</li>
            </ul>

            <p style={{ marginTop: '2rem' }}>
              E algumas que queremos praticar mais:
            </p>
            <ul className={styles.list}>
              <li>Usar o Radar para encontrar oportunidade que você não sabia que existia</li>
              <li>Contribuir com a comunidade quando você aprende algo novo</li>
              <li>Pedir ajuda cedo em vez de travar sozinho por dias</li>
              <li>Testar ferramenta nova que parece estranha ou diferente</li>
              <li>Registrar processo de construção, não só resultado</li>
              <li>Explorar ideia nova enquanto o projeto atual ainda está em andamento</li>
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

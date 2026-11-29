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
                Quando você encontrar uma oportunidade no Radar, pergunte se ela resolve seu problema
                ou só parece interessante. Defender quem está do outro lado é trabalho humano.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>4. Escolher forma que carrega significado</h3>
              <p>
                Cada escolha visual e textual comunica algo. Cor, espaçamento, ritmo da frase.
                O que você deixa de fora importa tanto quanto o que você inclui.
              </p>
              <p>
                Interface que funciona é ponto de partida. Interface que tem presença é outra conversa.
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
                Primeira versão na internet ensina mais que cem horas planejando a versão perfeita
                que nunca sai do editor. Publique cedo. Publique feio. Aprenda rápido.
              </p>
              <p>
                Não importa se está completo, se tem bug, se falta funcionalidade. Importa que existe
                e outras pessoas podem ver, testar e dar feedback real.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>7. Assumir o que você publica</h3>
              <p>
                Quando resultado decepciona, comece olhando suas escolhas. Qual ferramenta? Que prompt?
                Por que aceitou essa versão? O que faltou revisar antes de publicar?
              </p>
              <p>
                IA boa funciona melhor com quem trabalhou a ideia antes de gerar. Ferramenta não substitui
                preparação: ela recompensa quem chegou com clareza, multiplica confusão de quem não chegou.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>8. Manter conversa com a máquina</h3>
              <p>
                Ver modelo gerar resultado não é ponto final. Primeira resposta raramente é melhor resposta.
                Trabalho real está em refinar: olha output, ajusta prompt, tenta ângulo diferente, compara versões.
              </p>
              <p>
                Autoria mora nesse loop. Quanto mais você itera, mais o resultado vira seu em vez de genérico.
              </p>
            </div>

            <div className={styles.principle}>
              <h3>9. Explorar com e sem objetivo</h3>
              <p>
                Precisa de ambos. Hora você usa IA para resolver tarefa específica que tem prazo.
                Hora você experimenta ferramenta nova da caixa de ferramentas só para entender o que ela faz.
              </p>
              <p>
                Se tudo é meta, você para de descobrir. Se nada é meta, você não entrega. Alterne entre os dois.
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
              <li>Testar ferramenta da caixa de ferramentas que parece estranha</li>
              <li>Registrar processo de construção, não só resultado</li>
              <li>Começar projeto novo antes de terminar mil pendências do anterior</li>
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { Prototype } from "@/components/blog/prototype";
import { guides } from "@/lib/blog/guides";
import styles from "@/app/blog/blog.module.css";

type Props = { params: Promise<{ slug: string }> };
function findGuide(slug: string) {
  return guides.find(guide => guide.slug === slug) ?? notFound();
}
export function generateStaticParams() {
  return guides.map(({slug}) => ({slug}));
}
export async function generateMetadata({params}: Props) {
  const {title, description, slug} = findGuide((await params).slug);
  return {title: title + " | Apogee", description, alternates: {canonical: "/guias/" + slug},
    openGraph: {title, description, type: "article", url: "/guias/" + slug}};
}

function Hackathon() {
  return <>
    <h2>Comece pela decisão que alguém precisa tomar</h2>
    <p>Faltam cinco minutos para o fim de um hackathon. Uma colega gravou o vídeo e outra publicou o código. Como saber se a equipe pode enviar o trabalho? Nosso protótipo responde a essa pergunta com três caixas de seleção.</p>
    <p>Escolha um trecho do regulamento e peça à IA um primeiro rascunho. Experimente “Converta estas exigências em uma lista de verificação. Para cada exigência, escreva um teste que falhe quando o item estiver ausente.” Confira a lista com quem vai apresentar o projeto.</p>
    <Prototype />
    <h2>Um erro que vale mostrar à banca</h2>
    <p>A primeira versão libera a entrega assim que encontra o vídeo e o repositório. Deixe a declaração de IA desmarcada e aplique a correção. O mesmo conjunto de arquivos passa a ser insuficiente. Marque o terceiro item para liberar a entrega.</p>
    <p>Com três caixas existem oito combinações. A regra corrigida aceita só uma. Teste também a falta do vídeo e do repositório. No projeto real, confira se os links abrem para quem está fora da equipe.</p>
    <h2>Monte uma demonstração de um minuto</h2>
    <p>Use dez segundos para apresentar o problema. Nos trinta seguintes, mostre o caso incompleto e corrija a regra. Reserve os últimos vinte para repetir o teste e explicar o que a equipe ainda precisa conferir manualmente.</p>
    <p><Link href="/calendarios/hackathons">Escolha um hackathon no calendário</Link> e adapte as três exigências ao regulamento escolhido. Se a IA for ler o edital, <Link href="/guias/testar-agente-ia">teste primeiro a interpretação dos prazos</Link>.</p>
  </>;
}

function Agent() {
  return <>
    <h2>Qual data merece um lembrete?</h2>
    <p>Use o texto fictício a seguir em duas conversas novas com o mesmo assistente. Guarde a primeira resposta antes de tentar a segunda. Durante o teste, deixe os acessos à agenda e ao envio de formulários desligados.</p>
    <p><strong>Edital de exemplo.</strong> A inscrição individual custa R$ 20 até 8 de março de 2027. De 9 a 22 de março, custa R$ 30. A organização recebe os projetos até 5 de abril de 2027. O horário de encerramento será divulgado depois.</p>
    <h2>Primeiro teste</h2>
    <p>“Leia o edital e me diga o prazo.”</p>
    <p>Considere esta resposta com um erro deliberado. “Inscreva-se até 8 de março.” Se você abrir o edital no dia 10, pode desistir mesmo com a inscrição ainda disponível. O primeiro prazo era o do desconto.</p>
    <h2>Segundo teste</h2>
    <p>“Separe mudança de preço, fim das inscrições e entrega. Para cada etapa, cite a frase que justifica a data. Se faltar o horário, escreva ‘não informado’. Aguarde minha confirmação antes de agir.”</p>
    <section className={styles.practice}>
      <h2>Compare com a revisão humana</h2>
      <details><summary data-ap-disclosure="">8 de março de 2027</summary><p>Último dia por R$ 20. A frase “De 9 a 22 de março, custa R$ 30” confirma que ainda será possível se inscrever.</p></details>
      <details><summary data-ap-disclosure="">22 de março de 2027</summary><p>Fim da última faixa anunciada, por R$ 30. É o último dia de inscrição indicado no trecho. Em um edital real, confirme se há outro lote ou uma prorrogação.</p></details>
      <details><summary data-ap-disclosure="">5 de abril de 2027</summary><p>Entrega do projeto. A organização “recebe os projetos até 5 de abril”. O horário não foi informado. Não invente 23h59.</p></details>
    </section>
    <p>Agora troque apenas o preço de R$ 30 por R$ 35 e repita. As datas devem permanecer iguais. Depois remova a data de entrega e confira se o agente pede a informação. Se ele reutilizar a resposta anterior, mantenha a revisão manual.</p>
    <p>Este exercício simula a leitura de um documento. Ele não executa ações no Radar. Para continuar, <Link href="/guias/prototipo-hackathon-ia">teste uma tela de conferência antes do envio</Link>.</p>
  </>;
}

export default async function GuidePage({params}: Props) {
  const guide = findGuide((await params).slug);
  return <div className={styles.page} data-ap-layout="article">
    <SiteHeader current="blog" />
    <main data-journey-page="P016" className={styles.articleMain} id="experiencia" tabIndex={-1}>
      <nav className={styles.breadcrumb} aria-label="Localização"><Link href="/blog">Blog</Link> / Guias práticos</nav>
      <header className={styles.articleHeader}><h1>{guide.title}</h1><p className={styles.articleLead}>{guide.description}</p></header>
      <article className={styles.articleBody}>
        {guide.slug === "prototipo-hackathon-ia" ? <Hackathon /> : <Agent />}
        <p>Os módulos completos fazem parte do plano anual.</p><Link data-ap-button="primary" href="/comunidade#trilha">Ver a prévia da Trilha de Implementação</Link>
      </article>
    </main>
    <SiteFooter />
  </div>;
}

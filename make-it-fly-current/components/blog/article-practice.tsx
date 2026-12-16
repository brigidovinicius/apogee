import Link from "next/link";
import { articles, practiceKey } from "@/lib/blog/practice";
import styles from "@/app/blog/blog.module.css";

export function ArticlePractice({slug, heading, basePath}: {slug:string; heading:string; basePath:string}) {
  const link = (slug: string) => basePath + "/" + slug;
  switch (practiceKey(slug, heading)) {
    case "http": return <section className={styles.practice}>
      <h2>O que acontece se eu enviar o pedido duas vezes?</h2>
      <p>Você cadastra a Horta na agenda de projetos. O celular perde o sinal durante o envio. Antes de tocar de novo em salvar, confira qual operação a API executa.</p>
      <table><caption>Agenda local, iniciada vazia. Executamos duas chamadas iguais por linha, nesta ordem.</caption>
        <thead><tr><th scope="col">Pedido</th><th scope="col">Primeira vez</th><th scope="col">Segunda vez</th></tr></thead>
        <tbody>
          <tr><th scope="row">POST /projetos</th><td>Cria a Horta com ID 1.</td><td>Cria outra com ID 2.</td></tr>
          <tr><th scope="row">PUT /projetos/1</th><td>Substitui o projeto 1 pela versão pronta.</td><td>O projeto 1 continua pronto.</td></tr>
          <tr><th scope="row">GET /projetos</th><td>Lista dois projetos.</td><td>Lista os mesmos dois.</td></tr>
          <tr><th scope="row">DELETE /projetos/1</th><td>Remove o projeto 1 e responde 200.</td><td>Responde 404. Só resta o 2.</td></tr>
        </tbody>
      </table>
      <p>O PUT enviou a representação completa <code>{'{"nome":"Horta","etapa":"pronto"}'}</code> ao mesmo endereço. O DELETE mostra por que idempotência se refere ao efeito desejado no servidor. O código da resposta pode mudar. Neste exemplo o POST cria um registro por chamada. Outras APIs aceitam uma chave para evitar duplicatas.</p>
      <p>Teste de 16/12/2026 com dados fictícios. Confira <Link href={link("quando-usar-retentativas-com-backoff-exponencial-e-jitter-em-cham-f0a0d12ea82362d7b8637eca")}>quando repetir uma requisição</Link>, <Link href={link("como-apis-indicam-a-proxima-pagina-de-uma-lista-55d10fbc2da393802d77227a")}>como buscar a página seguinte</Link> e <Link href="/comunidade#trilha">como revisar uma tarefa de IA</Link>.</p>
    </section>;
    case "precision": return <section className={styles.practice}>
      <h2>O filtro encontrou oito das doze bolsas que serviam para você</h2>
      <p>Em uma lista fictícia de 20 bolsas, uma pessoa revisou os critérios e encontrou 12 compatíveis. O modelo sugeriu dez. Dessas, oito eram compatíveis e duas eram alarmes falsos. Quatro bolsas boas ficaram de fora.</p>
      <table><caption>O mesmo conjunto com dois limiares de recomendação</caption>
        <thead><tr><th scope="col">Filtro</th><th scope="col">Sugestões</th><th scope="col">Acertos</th><th scope="col">Perdidas</th></tr></thead>
        <tbody><tr><th scope="row">Inicial</th><td>10</td><td>8</td><td>4</td></tr><tr><th scope="row">Mais amplo</th><td>15</td><td>10</td><td>2</td></tr></tbody>
      </table>
      <p><strong>Precisão</strong> é a fração das sugestões que servem. Oito acertos em dez dão 80%. <strong>Recall</strong> é a fração das bolsas compatíveis que o filtro encontrou. Oito em doze dão 66,7%.</p>
      <p>Ao baixar o limiar, entram mais cinco sugestões e só duas servem. A precisão cai para 10/15 (66,7%) e o recall sobe para 10/12 (83,3%). Você revisaria três alarmes falsos a mais para recuperar duas bolsas?</p>
      <p><Link href={link(articles.classification.slug)}>Entenda como o modelo escolhe entre duas ou mais classes.</Link></p>
    </section>;
    case "classification":
    case "regression": return <p><Link href={link(articles.precision.slug)}>Calcule precisão e recall com um filtro de bolsas e compare dois limiares.</Link></p>;
    case "prompt": return <section className={styles.practice}>
      <h2>Duas instruções para o mesmo aviso</h2>
      <p>O ASD-STE100 foi desenvolvido para escrever documentação técnica em inglês simplificado. Este exercício em português é uma adaptação editorial, sem certificação de conformidade.</p>
      <p><strong>Entrada fictícia.</strong> “A taxa aumenta em 9 de março. O formulário aceita propostas até 22 de março.”</p>
      <p><strong>Instrução 1.</strong> “Resuma o aviso.”</p>
      <p><strong>Saída de exemplo.</strong> “A taxa aumenta antes do fim das inscrições em março.” As duas datas desapareceram.</p>
      <p><strong>Instrução 2.</strong> “Use uma frase por ação. Preserve cada data. Marque como desconhecido o horário ausente.”</p>
      <p><strong>Saída de exemplo.</strong> “A taxa aumenta em 9 de março. Envie a proposta até 22 de março. Horário desconhecido.”</p>
      <p>Confira se cada data manteve sua função e se o texto inventou algum detalhe. Repita o teste no seu modelo e <Link href="/comunidade#ferramentas">conheça a Caixa de Ferramentas do plano anual</Link>.</p>
    </section>;
    case "build": return <section className={styles.practice}>
      <h2>Como reconhecer a nova ferramenta no terminal</h2>
      <p>Segundo o <a href="https://forum.cursor.com/t/cursor-is-now-grok-build/179623">anúncio de 30 de novembro</a>, o editor Cursor passou a se chamar Grok Build. A interface de terminal é o Grok Build TUI. O Grok Bot citado na trilha da Apogee é outra ferramenta.</p>
      <p>No Mac de teste, em 16/12/2026, <code>grok --version</code> devolveu a versão 2.0.15. Com <code>grok --help</code>, confirmamos o nome Grok Build TUI e a opção <code>--cwd</code> para escolher a pasta de trabalho. Essa verificação local não abre o editor nem envia o projeto a um modelo.</p>
      <p>Antes de pedir uma alteração, rode o teste que descreve o comportamento atual. Por exemplo, <Link href={link(articles.http.slug)}>compare dois POSTs e dois PUTs</Link>. Depois da mudança, repita e confira os IDs.</p>
    </section>;
    default: return null;
  }
}

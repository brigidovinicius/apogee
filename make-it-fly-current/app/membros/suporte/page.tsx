import { actionLabels } from "@/lib/action-labels";
import { MemberPageHero } from "@/components/members/member-page-hero";
import Link from "next/link";
import { getCurrentMember } from "@/lib/members/dal";
import { MemberWorkspace } from "@/components/members/member-workspace";
import styles from "@/components/members/members.module.css";
export const metadata = { title: "Suporte e próximos passos" };
export default async function SupportPage() {
  // Help remains available when the visitor is signed out, blocked or the
  // authentication provider is temporarily unavailable. No private data is read.
  const member = await getCurrentMember().catch(() => null);
  return <MemberWorkspace member={member} current="suporte"><div className={styles.container}>{member ? <MemberPageHero area="suporte" title="Como podemos ajudar?" /> : <header className={styles.pageHead}><div><h1 className={styles.title}>Como podemos ajudar?</h1></div></header>}
    <section className={styles.panel}><h2 data-ap-heading="">Fale com a Apogee</h2><p>Escreva para contato@apogee.community. Se já tem conta, use o e-mail cadastrado. Se você digitou o e-mail errado ou perdeu acesso a ele, escreva de um endereço que você possa acessar e informe seu nome de usuário, se lembrar.</p><p>Ajuda com acesso, assinatura, benefícios, cancelamento, reembolso ou seus dados, mesmo sem entrar na plataforma. Para interromper avisos, indique quais deseja cancelar.</p><p>Não envie senhas, códigos de autenticação, dados completos de cartão ou documentos de menores.</p><a data-ap-button="primary" href="mailto:contato@apogee.community">Escrever para o suporte</a></section>
    <section className={styles.panel}><h2 data-ap-heading="">Gerenciar acesso e conta</h2>{member && <p>Para recuperar sua senha, saia da conta e escolha “Esqueci minha senha” na tela de entrada.</p>}<p><Link data-ap-button="secondary" href="/membros/assinatura">Assinatura, faturas e cancelamento da renovação</Link></p><p><Link data-ap-button="secondary" href="/membros/forum">Conversas da comunidade</Link></p></section>
    {!member ? <p><Link data-ap-button="secondary" href="/membros/entrar">{actionLabels.signIn}</Link>{" "}<Link data-ap-button="secondary" href="/membros/esqueci-senha">Recuperar senha</Link></p> : null}
  </div></MemberWorkspace>;
}

import { ArrowUp, ArrowUpRight, BookOpen, CreditCard } from "lucide-react";
import type { Product } from "@/content/products";
import { CourseQuestion } from "./course-question";
import styles from "./course-faq.module.css";

function isPurchase({ insight }: Product["faq"][number]) {
  return insight === "faq_cost" || insight === "faq_membership" || insight === "faq_access";
}

export function CourseFaq({ product }: { product: Product }) {
  const groups = [
    { title: "Sobre o curso", icon: BookOpen, items: product.faq.filter(item => !isPurchase(item)), references: product.references },
    { title: "Compra e acesso", purchase: true, icon: CreditCard, items: product.faq.filter(isPurchase) },
  ];

  return (
    <section id="duvidas" className={styles.faq} aria-labelledby="faq-title">
      <h2 id="faq-title">Dúvidas <em>frequentes</em></h2>
      <div className={styles.groups}>
        {groups.map(({ title, icon: Icon, items, references, purchase }) => (
          <div className={styles.group} key={title}>
            <h3><Icon size={22} aria-hidden="true" />{title}</h3>
            {items.map(({ question, answer, link, insight }) => (
              <CourseQuestion key={question} question={question} insight={insight}>
                <p>{answer}</p>
                {link && <a href={link.url} target="_blank" rel="noreferrer">{link.label}<ArrowUpRight size={16} aria-hidden="true" /></a>}
              </CourseQuestion>
            ))}
            {!!references?.length && (
              <CourseQuestion question="Onde posso conhecer a ferramenta?">
                <nav aria-label="Referências do conteúdo">
                  {references.map(({ label, url }) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={16} aria-hidden="true" /></a>
                  ))}
                </nav>
              </CourseQuestion>
            )}
            {purchase && product.offer.checkout && (
              <a href="#oferta" data-ap-button="primary" data-ap-size="large">
                Ver a oferta do curso <ArrowUp size={18} aria-hidden="true" />
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

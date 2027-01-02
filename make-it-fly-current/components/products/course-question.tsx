import type { ReactNode } from "react";
import type { Product } from "@/content/products";
import styles from "./course-faq.module.css";

type QuestionProps = {
  question: string;
  insight?: Product["faq"][number]["insight"];
  children: ReactNode;
};

export function CourseQuestion({ question, insight, children }: QuestionProps) {
  return (
    <details data-grok-open={insight}>
      <summary data-ap-disclosure="" data-ap-size="large">
        <span>{question}</span>
      </summary>
      <div className={styles.answer}>{children}</div>
    </details>
  );
}

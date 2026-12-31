"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { GlassDialog } from "@/components/ui/glass-dialog";
import type { Product } from "@/content/products";
import styles from "./course-faq.module.css";

type QuestionProps = {
  question: string;
  insight?: Product["faq"][number]["insight"];
  children: ReactNode;
};

const subscribe = () => () => {};
const hasWindow = () => typeof HTMLDialogElement !== "undefined" && !!HTMLDialogElement.prototype.showModal;
const inlineOnly = () => false;

export function CourseQuestion({ question, insight, children }: QuestionProps) {
  const details = useRef<HTMLDetailsElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const enhanced = useSyncExternalStore(subscribe, hasWindow, inlineOnly);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) dialog.current?.showModal();
  }, [mounted]);

  function collapse() {
    if (details.current) details.current.open = false;
  }

  // Keep the native toggle for measurement and inline answers before hydration.
  return (
    <>
      <details ref={details} data-grok-open={insight}>
        <summary data-ap-disclosure="" data-ap-size="large" aria-haspopup={enhanced ? "dialog" : undefined} onClick={() => {
          if (details.current?.open || !enhanced) return;
          if (dialog.current) dialog.current.showModal();
          else setMounted(true);
        }}>
          <span>{question}</span><ArrowUpRight size={18} aria-hidden="true" />
        </summary>
        {!mounted && <div className={styles.inline}>{children}</div>}
      </details>
      {mounted && (
        <GlassDialog heading="Grok Bot" className={styles.window} dialogRef={dialog} dismissOutside
          aria-labelledby={title} closeLabel="Fechar resposta" onMinimize={collapse}
          onClose={() => { collapse(); setMounted(false); }}>
          <h3 id={title}>{question}</h3>
          <div className={styles.answer}>{children}</div>
          <button type="button" data-ap-button="secondary" onClick={() => dialog.current?.close()}>
            Voltar às dúvidas
          </button>
        </GlassDialog>
      )}
    </>
  );
}

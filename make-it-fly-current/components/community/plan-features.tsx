"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./community-editorial.module.css";

export function PlanFeatures({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  return <div className={styles.planDetails}>
    <button type="button" aria-expanded={expanded} aria-controls={id}
      onClick={() => setExpanded(value => !value)} data-ap-button="secondary">
      {label} <ChevronDown size={16} aria-hidden="true" />
    </button>
    <ul id={id} className={styles.features}>{children}</ul>
  </div>;
}

import type { ReactNode } from "react";
import type { MemberSection } from "./member-bar";
import styles from "./member-page-hero.module.css";

export function MemberPageHero({ area, title, summary, children, leading }: {
  area: MemberSection;
  title: ReactNode;
  summary?: ReactNode;
  children?: ReactNode;
  leading?: ReactNode;
}) {
  return <header className={styles.hero} data-member-hero={area} data-ap-art={area}>
    <div className={styles.intro}>
      {leading}
      <div>
        <h1>{title}</h1>
        {summary && <p>{summary}</p>}
        {children && <div className={styles.actions}>{children}</div>}
      </div>
    </div>
    <span className={styles.artwork} aria-hidden="true" />
  </header>;
}

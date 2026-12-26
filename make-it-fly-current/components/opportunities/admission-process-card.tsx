import { SaveOpportunityButton } from "./save-opportunity";
import { interfaceText } from "@/lib/presentation-text.mjs";
import Link from "next/link";
import type { AdmissionGroup } from "@/lib/opportunities/admission-processes";
import { OpportunityBenefits, OpportunityCosts } from "./opportunity-financials";
import { OpportunityCountdown } from "./opportunity-countdown";
import styles from "./opportunities.module.css";
import { opportunityDetailPath } from "@/lib/opportunities/detail-path";
import { publicOpportunityPath } from "@/lib/opportunities/discovery";
import type { StudentOpportunity } from "@/lib/opportunities/types";
import { ShareButton } from "@/components/site/share-button";

export function AdmissionProcessCard({ group, anchorId, management = false, detailHref, publicCatalogue = false }: {
  group: AdmissionGroup;
  anchorId?: string;
  management?: boolean;
  detailHref?: (course: StudentOpportunity) => string;
  publicCatalogue?: boolean;
}) {
  const first = group.courses[0];
  const sharedWindow = group.courses.every((course) => course.deadline === first.deadline && course.deadlineAt === first.deadlineAt && course.opportunityStatus === first.opportunityStatus);
  const sharedUrl = group.courses.every((course) => course.officialUrl === first.officialUrl);
  const titleId = anchorId ? "title-" + anchorId : undefined;
  return <article data-ap-card="" id={anchorId} tabIndex={anchorId ? -1 : undefined} aria-labelledby={titleId} className={styles.card}>
    <div className={styles.cardTopline}><span className={styles.kind}>Ingresso por vestibular{sharedWindow && first.opportunityStatus === "upcoming" ? " · Em breve" : ""}</span></div>
    <div className={styles.cardMain}>
      <p className={styles.organization}>{interfaceText(first.organization)}</p>
      <h3 id={titleId}>{interfaceText(group.title)}</h3>
      <p className={styles.summary}>Um processo seletivo · {group.courses.length} {group.courses.length === 1 ? "opção de curso corresponde" : "opções de curso correspondem"} aos filtros.</p>
    </div>
    <p className={styles.coursePreview}>{[...new Set(group.courses.map(course => interfaceText(course.title).split(/ [\u2013\u2014-] /)[0]))].slice(0, 4).join(" · ")}{group.courses.length > 4 ? " e outros." : ""}</p>
    <p className={styles.admissionDeadline}>{sharedWindow ? interfaceText(first.deadlineLabel) : "Consulte o prazo de cada opção de curso."}</p>
    {sharedWindow && first.deadline && !first.deadlineAt ? <small>Horário de encerramento não informado.</small> : null}
    {sharedWindow ? <OpportunityCountdown opportunity={first} /> : null}
    <details className={styles.admissionOptions}>
      <summary data-ap-disclosure="">{management ? "Ver cursos e requisitos" : "Ver cursos"} ({group.courses.length})</summary>
      <ul tabIndex={0} aria-label="Cursos, câmpus, vagas e requisitos disponíveis">{group.courses.map((course) => <li key={course.id}>
        <h4>{interfaceText(course.title)}</h4>
        <p>{interfaceText(course.location)} · {course.level}</p>
        {management ? <p>{interfaceText(course.eligibility)}</p> : null}
        <OpportunityBenefits opportunity={course} />
        {management ? <dl className={styles.details}><OpportunityCosts opportunity={course} /></dl> : null}
        {!sharedWindow ? <p>{interfaceText(course.deadlineLabel)}{course.opportunityStatus === "upcoming" ? " · Inscrições futuras" : ""}</p> : null}
        {!management ? <Link aria-label={(publicCatalogue ? "Ver resumo deste curso · " : "Ver detalhes deste curso · ") + interfaceText(course.title)} prefetch={false} data-ap-button="secondary" className={`${styles.externalLink} ${styles.detailButton}`} href={detailHref?.(course) ?? opportunityDetailPath(course.id)}>{publicCatalogue ? "Ver resumo deste curso" : "Ver detalhes deste curso"}</Link> : !sharedUrl ? <Link data-ap-button="primary" className={`${styles.externalLink} ${styles.detailButton}`} href={course.officialUrl} target="_blank" rel="noopener noreferrer">Ver fonte oficial deste curso</Link> : null}
        {!management&&<SaveOpportunityButton id={course.id} title={course.title}/>}
        <ShareButton title={interfaceText(course.title)} path={publicOpportunityPath(course)} compact />
        <p>{course.verificationMethod === "admin" ? "Atualizado pela equipe" : "Fonte consultada"} em <time dateTime={course.verificationTimestamp ?? course.verifiedAt}>{course.verifiedAt.split("-").reverse().join("/")}</time></p>
        {management ? <Link aria-label={"Editar ou excluir este curso · " + interfaceText(course.title)} data-ap-button="primary" className={`${styles.externalLink} ${styles.detailButton}`} href={`/admin/radar?editar=${encodeURIComponent(course.id.replace(/^radar-/, ""))}`}>Editar ou excluir este curso</Link> : null}
      </li>)}</ul>
    </details>
    {management && sharedUrl ? <div className={styles.cardFooter} data-ap-card-actions="">
      <Link data-ap-button="primary" className={`${styles.externalLink} ${styles.detailButton}`} href={first.officialUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver página oficial de ${interfaceText(group.title)}`}>
        Ver processo seletivo
      </Link>
    </div> : null}
  </article>;
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminNotice, AdminPageHeader, adminStyles as styles } from "@/components/admin/admin-ui";
import { editorialPath, requireEditorialMember } from "@/lib/editorial/access";
import { editorialAreas, editorialLabels, hasEditorialCapability } from "@/lib/editorial/permissions";

export const metadata: Metadata = { title: "Área editorial" };

export default async function EditorialHome() {
  const { access } = await requireEditorialMember(editorialPath);
  const areas = editorialAreas.filter((area) => hasEditorialCapability(access, `${area}.read`));
  if (!areas.length) notFound();

  return <div className={styles.content}>
    <AdminPageHeader eyebrow="Apogee" title="Área editorial" description="Acompanhe pautas, oportunidades e revisões privadas." />
    {access.ready ? <nav aria-label="Editorias" className={styles.radarAction}>
      {areas.map((area) => <Link key={area} href={`${editorialPath}/${area}`} data-ap-button="primary">{editorialLabels[area]}</Link>)}
      {access.manage ? <Link href={`${editorialPath}/acessos`} data-ap-button="secondary">Gerenciar acessos</Link> : null}
    </nav> : <AdminNotice title="Área em preparação" description="A base editorial ainda precisa ser instalada." />}
  </div>;
}

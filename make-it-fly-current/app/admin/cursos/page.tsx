import { AdminPageHeader } from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/members/dal";
import { library } from "@/lib/courses/library";
import { AI_TEAM_SLUG } from "@/content/products";
import { Uploader } from "./uploader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Aulas do curso" };

export default async function CourseAdmin() {
  await requireAdmin("/admin/cursos");
  const current = await library().catch(() => null);
  return <>
    <AdminPageHeader eyebrow="Cursos avulsos" title="Sua equipe de funcionários IA"
      description="Organize os vídeos e materiais do Grok Bot. Salvar aulas não abre as vendas."
      aside={current?.lessons.length ? <a href={"/membros/cursos/"+AI_TEAM_SLUG} data-ap-button="secondary">Ver prévia</a> : undefined} />
    {current ? <Uploader initial={current} /> :
      <p role="alert">Não foi possível ler as aulas. Confira o armazenamento antes de fazer alterações.</p>}
  </>;
}

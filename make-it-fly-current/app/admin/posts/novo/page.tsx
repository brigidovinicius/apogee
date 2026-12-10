import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/access";

export const dynamic = "force-dynamic";

export default async function AdminNewPostPage() {
  await requireAdmin("/admin/posts/novo");
  redirect("/membros/editorial/blog/sugestoes/nova");
}

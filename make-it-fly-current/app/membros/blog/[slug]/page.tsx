import { blogSelection, type BlogQuery } from "@/lib/blog/navigation";
import { BlogArticle, generateArticleMetadata } from "@/components/blog/blog-article";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { requireSignedInMember } from "@/lib/members/dal";
export const dynamic = "force-dynamic";
export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  return { ...await generateArticleMetadata(props), robots: { index: false, follow: false } };
}
export default async function MemberBlogArticlePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<BlogQuery> }) {
  const { slug } = await params;
  const query = await searchParams;
  const source = query.origem === "lista" ? blogSelection(query).articleSearch : "";
  const member = await requireSignedInMember(`/membros/blog/${encodeURIComponent(slug)}${source}`);
  return <MemberWorkspace member={member} current="blog"><BlogArticle params={params} searchParams={searchParams} member /></MemberWorkspace>;
}

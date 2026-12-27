import type { BlogQuery } from "@/lib/blog/navigation";
import { BlogArticle, generateArticleMetadata } from "@/components/blog/blog-article";
export const dynamic = "force-dynamic";
export const generateMetadata = generateArticleMetadata;
export default async function BlogArticlePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<BlogQuery> }) {
  return BlogArticle({ params, searchParams });
}

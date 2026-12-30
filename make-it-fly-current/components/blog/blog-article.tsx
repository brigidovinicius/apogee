import { contentMarker } from "@/lib/content-store";
import { practiceMetadata } from "@/lib/blog/practice";
import { ArticlePractice } from "./article-practice";
import { articleContent } from "@/lib/blog/editorial-review";
import { interfaceText } from "@/lib/presentation-text.mjs";
import { BrandMark } from "@/components/ui/brand-mark";
import { blogReturn, type BlogQuery } from "@/lib/blog/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { ShareButton } from "@/components/site/share-button";
import { getPublicPost, listPostMedia } from "@/lib/blog/data";
import { blogMediaUrl } from "@/lib/blog/media";
import { articleMediaCaption } from "@/lib/blog/media-caption.mjs";
import { articleReferenceParts, trustedArticleReference } from "@/lib/blog/article-links.mjs";
import { categoryLabel, postDate } from "@/lib/blog/shared";
import { parseVideoUrl } from "@/lib/blog/video";
import styles from "@/app/blog/blog.module.css";


const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
function ReferenceText({text,references}:{text:string;references:{url:string}[]}){
  return articleReferenceParts(interfaceText(text),references).map((part,index)=>part.href
    ? <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">{part.text}</a>
    : part.text);
}

export async function generateArticleMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublicPost(slug);
  if (!post) return { title: "Artigo não encontrado | Apogee", robots: { index: false } };
  const { title, description } = practiceMetadata(post.slug, interfaceText(post.title),
    interfaceText(post.seoTitle || post.title), interfaceText(post.seoDescription || post.excerpt));
  const media = post.coverMediaId ? await listPostMedia(post.id) : [];
  const cover = media.find((item) => item.id === post.coverMediaId);
  const image = cover ? { url: blogMediaUrl(cover.id), alt: cover.alt, width: cover.width, height: cover.height } : null;
  return {
    title: `${title} | Apogee`, description,
    robots: post.seoNoIndex ? { index: false, follow: true } : undefined,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { title, description, url: `/blog/${post.slug}`, type: "article", publishedTime: postDate(post)?.toISOString(), modifiedTime: post.updatedAt.toISOString(), authors: [post.authorName], images: image ? [image] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image.url] : undefined },
  };
}

export async function BlogArticle({ params, searchParams, member = false }: { params: Promise<{ slug: string }>; searchParams?: Promise<BlogQuery>; member?: boolean }) {
  const basePath = member ? "/membros/blog" : "/blog";
  const back = blogReturn(basePath, await searchParams ?? {}, (await params).slug);
  const Content = member ? "div" : "main";
  const { slug } = await params;
  const post = await getPublicPost(slug);
  if (!post) notFound();
  const date = postDate(post);
  const media = await listPostMedia(post.id);
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const cover = post.coverMediaId ? mediaById.get(post.coverMediaId) : null;
  const coverCaption = articleMediaCaption(cover?.caption);
  const video = post.videoUrl ? parseVideoUrl(post.videoUrl) : null;
  const { paragraphs, references } = articleContent(post.body);
  const bodyBlocks = paragraphs.flatMap((paragraph) => paragraph.split(/\n(?=##[ \t]+\S)/));
  const headings = bodyBlocks.map(paragraph => /^##[ \t]+(\S[^\n]*)(?:\n([\s\S]+))?$/.exec(paragraph));
  const withIndex = headings.filter(Boolean).length >= 3;
  const marker = post.seoNoIndex ? {} : await contentMarker(member ? "P035" : "P004",post.id,basePath+"/"+post.slug);
  const measured = "data-cj-item" in marker;
  const jsonLd = {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title,
    description: post.excerpt, datePublished: date?.toISOString(), dateModified: post.updatedAt.toISOString(),
    author: { "@type": post.authorName.startsWith("Redação Apogee") ? "Organization" : "Person", name: post.authorName },
    inLanguage: "pt-BR",
    citation: references.flatMap(source => {const url=trustedArticleReference(source.url);return url?[{ "@type": "CreativeWork", name: source.title, url }]:[];}),
    publisher: { "@type": "Organization", name: "Apogee", url: "https://www.apogee.community" },
    mainEntityOfPage: `https://www.apogee.community/blog/${post.slug}`,
    image: cover ? `https://www.apogee.community${blogMediaUrl(cover.id)}` : undefined,
  };

  return <div className={styles.page} data-member-blog={member || undefined} data-ap-layout={member ? undefined : "article"}>
    {!member && <SiteHeader current="blog" />}
    <Content {...marker} id={member ? undefined : "experiencia"} tabIndex={-1} className={styles.articleMain}>
      <nav className={styles.breadcrumb} aria-label="Localização"><Link href={back}>Blog</Link><span aria-hidden>/</span><span>{categoryLabel(post.category)}</span></nav>
      <header className={styles.articleHeader}>
        {member && <p className={styles.eyebrow}>{categoryLabel(post.category)} / Apogee</p>}
        <h1>{interfaceText(post.title)}</h1>
        <p className={styles.articleLead}>{interfaceText(post.excerpt)}</p>
        <div className={styles.articleByline}>
          <span>Por {interfaceText(post.authorName)}</span>
          {date ? <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time> : null}
        </div>
      </header>
      <div className={styles.shareRow}>
        <ShareButton title={`${interfaceText(post.title)} | Apogee`} path={`/blog/${encodeURIComponent(post.slug)}`} compact={!member} />
      </div>
      {cover ? <figure className={styles.coverFigure}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.coverImage} src={blogMediaUrl(cover.id)} alt={interfaceText(cover.alt)} width={cover.width} height={cover.height} />
        {coverCaption ? <figcaption><ReferenceText text={coverCaption} references={references} /></figcaption> : null}
      </figure> : null}
      {withIndex && <nav className={styles.contents} aria-label="Neste artigo">
        <details>
          <summary data-ap-disclosure="">Neste artigo</summary>
          <ol>{headings.map((heading, index) => heading && <li key={index}>
            <a href={"#secao-" + index}>{interfaceText(heading[1].trimEnd())}</a>
          </li>)}</ol>
        </details>
      </nav>}
      <article className={styles.articleBody}>
        <ArticlePractice slug={post.slug} heading={interfaceText(post.title)} basePath={basePath} />
        {bodyBlocks.map((paragraph, index) => {
        const zone = measured ? {
          "data-cj-middle": bodyBlocks.length >= 3 && index === Math.floor(bodyBlocks.length/2) ? "" : undefined,
          "data-cj-last": index === bodyBlocks.length-1 ? "" : undefined,
        } : {};
        const heading = headings[index];
        if (heading) {
          const [, title, prose] = heading;
          return <Fragment key={index}>
            <h2 {...zone} id={withIndex ? "secao-" + index : undefined}><ReferenceText text={title.trimEnd()} references={references} /></h2>
            {prose ? <p><ReferenceText text={prose} references={references} /></p> : null}
          </Fragment>;
        }
        const marker = /^\[\[media:([a-f0-9-]{36})\]\]$/.exec(paragraph.trim());
        const image = marker ? mediaById.get(marker[1]) : null;
        const imageCaption = articleMediaCaption(image?.caption);
        return image ? <figure {...zone} className={styles.inlineFigure} key={index}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={blogMediaUrl(image.id)} alt={interfaceText(image.alt)} width={image.width} height={image.height} loading="lazy" />
          {imageCaption ? <figcaption><ReferenceText text={imageCaption} references={references} /></figcaption> : null}
        </figure> : <p {...zone} key={index}><ReferenceText text={paragraph} references={references} /></p>;
      })}{video ? <div className={styles.videoFrame}><iframe src={video.src} title={`Vídeo do artigo no ${video.provider}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div> : null}</article>
      {references.length ? <section className={styles.sources} aria-labelledby="article-sources" data-blog-article-sources>
        <h2 id="article-sources">Fontes</h2>
        <ul>{references.map((source, index) => {
          const url = trustedArticleReference(source.url);
          const title = interfaceText(source.title);
          return <li key={`${source.url}-${index}`}>
            {url ? <a href={url} target="_blank" rel="noopener noreferrer">{title}</a> : title}
          </li>;
        })}</ul>
      </section> : null}
      <div data-cj-end={measured ? "" : undefined} className={styles.articleEnd}><span><BrandMark /></span><p>Mais ideias para seguir em frente</p><Link data-ap-button="primary" href={back}>← Voltar ao blog</Link></div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </Content>
    {!member && <SiteFooter />}
  </div>;
}

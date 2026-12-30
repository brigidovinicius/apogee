import { blogSelection } from "@/lib/blog/navigation";
import { guides } from "@/lib/blog/guides";
import { MemberPageHero } from "@/components/members/member-page-hero";
import { interfaceText } from "@/lib/presentation-text.mjs";
import { ResultFocus } from "@/components/site/result-focus";
import Link from "next/link";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getCoverMedia, listPublicPosts } from "@/lib/blog/data";
import { blogMediaUrl } from "@/lib/blog/media";
import { BLOG_CATEGORIES, categoryLabel, postDate } from "@/lib/blog/shared";
import styles from "@/app/blog/blog.module.css";




const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

export async function BlogIndex({ searchParams, member = false }: { searchParams: Promise<{ tema?: string; pagina?: string }>; member?: boolean }) {
  const basePath = member ? "/membros/blog" : "/blog";
  const Content = member ? "div" : "main";
  const query = await searchParams;
  const { category, page, articleSearch } = blogSelection(query);
  const { posts, total, pages } = await listPublicPosts(category, page);
  const pageUnavailable = total > 0 && page > pages;
  const coverRows = await getCoverMedia(posts.flatMap((post) => post.coverMediaId ? [post.coverMediaId] : []));
  const covers = new Map(coverRows.map((media) => [media.id, media]));
  const pageUrl = (next: number) => `${basePath}?${new URLSearchParams({ ...(category ? { tema: category } : {}), pagina: String(next) })}`;

  const renderPost = (post: (typeof posts)[number], index: number) => {
    const date = postDate(post);
    const cover = post.coverMediaId ? covers.get(post.coverMediaId) : null;
    const lead = index === 0;
    const showCover = (lead || index >= 3) && cover?.postId === post.id;
    return <article data-cj-post={lead ? "featured" : "list"} id={`artigo-${post.slug}`} tabIndex={-1} className={`${styles.card} ${lead ? styles.leadCard : ""}`} key={post.id}>
      <Link href={`${basePath}/${post.slug}${articleSearch}`} className={styles.cardLink} aria-label={`Ler ${interfaceText(post.title)}`}>
        <div className={styles.cardText}>
          <div className={styles.cardMeta}><span>{categoryLabel(post.category)}</span>{date ? <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time> : null}</div>
          <h3 data-ap-heading="">{interfaceText(post.title)}</h3>
          <p>{interfaceText(post.excerpt)}</p>
        </div>
        {showCover && cover ? <div className={styles.cardArt}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.coverImage} src={blogMediaUrl(cover.id)} alt={interfaceText(cover.alt)} width={cover.width} height={cover.height} loading={lead ? "eager" : "lazy"} />
        </div> : null}
        <span data-ap-button="secondary" className={styles.readMore}>Ler artigo</span>
      </Link>
    </article>;
  };

  return <div className={`${styles.page} ${styles.indexPage}`} data-member-blog={member || undefined}>
    {!member && <SiteHeader current="blog" />}
    <Content data-journey-page={member ? "P034" : "P003"} id={member ? undefined : "experiencia"} tabIndex={-1} className={styles.main}>
      {member ? <MemberPageHero area="blog" title="Blog" summary="Ciência, tecnologia e empreendedorismo." /> :
        <section className={styles.hero}><h1>Blog</h1><p>Ciência, tecnologia e empreendedorismo.</p></section>}
      {!member && !category && page === 1 && <nav className={styles.categories} aria-label="Guias práticos">
        {guides.map(guide => <Link key={guide.slug} href={"/guias/" + guide.slug}>{guide.title}</Link>)}
      </nav>}
      <nav className={styles.categories} aria-label="Temas do blog">
        <Link href={basePath} aria-current={!category ? "page" : undefined}>Todos os temas</Link>
        {BLOG_CATEGORIES.map((item) => <Link key={item.value} href={`${basePath}?tema=${item.value}`} aria-current={category === item.value ? "page" : undefined}>{item.label}</Link>)}
      </nav>
      <ResultFocus key={articleSearch} />
      <div data-ap-reveal="" className={styles.sectionHeading}><h2 data-ap-heading="" data-ap-title="">{category ? categoryLabel(category) : page === 1 ? "Em destaque" : "Publicações"}</h2><span>{total} artigo{total === 1 ? "" : "s"}</span></div>
      {posts.length ? <>
        <div className={styles.frontGrid} data-count={Math.min(posts.length, 3)}>
          <div>{renderPost(posts[0], 0)}</div>
          {posts.length > 1 ? <div className={styles.secondary}>{posts.slice(1, 3).map((post, index) => renderPost(post, index + 1))}</div> : null}
        </div>
        {posts.length > 3 ? <div className={styles.grid}>{posts.slice(3).map((post, index) => renderPost(post, index + 3))}</div> : null}
      </> : <div className={styles.empty}>
        <p>{pageUnavailable ? "Esta página de artigos não existe." : category ? "Nenhum artigo publicado neste tema." : "Nenhum artigo publicado."}</p>
        {pageUnavailable && <Link data-ap-button="secondary" href={pageUrl(pages)}>Abrir a última página com artigos</Link>}
        {!pageUnavailable && category && <Link data-ap-button="secondary" href={basePath}>Ver todos os temas</Link>}
      </div>}
      {!pageUnavailable && pages > 1 ? <nav className={styles.pagination} aria-label="Páginas do blog">
        {page > 1 ? <Link data-ap-button="secondary" href={pageUrl(page - 1)}>← Anterior</Link> : <span />}
        <span>Página {page} de {pages}</span>
        {page < pages ? <Link data-ap-button="secondary" href={pageUrl(page + 1)}>Próxima →</Link> : <span />}
      </nav> : null}
    </Content>
    {!member && <SiteFooter />}
  </div>;
}

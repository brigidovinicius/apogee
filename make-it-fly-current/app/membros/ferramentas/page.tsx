import { actionLabels } from "@/lib/action-labels";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { LockedMemberArea } from "@/components/members/locked-member-area";
import { MemberWorkspace } from "@/components/members/member-workspace";
import { ProductMark } from "@/components/site/product-mark";
import { productDomain } from "@/lib/brand/domain";
import { toolBrand } from "@/lib/toolbox/brands";
import { ResourceHeader } from "@/components/members/resource-header";
import navigation from "@/components/members/resource-header.module.css";
import memberStyles from "@/components/members/members.module.css";
import { toolboxReturnPath } from "@/lib/billing/community-navigation";
import { memberToolbox } from "@/lib/toolbox/store";
import { reviewedSkill, skillContent } from "@/lib/toolbox/skill-content";
import { SkillActions } from "./skill-actions";
import { repositoryEditorial } from "@/lib/toolbox/repository-editorial";
import { isGitHubRepository, isRepositoryCategory, repositoryModes, repositoryPrompt, repositoryReadingScope, repositorySetup } from "@/lib/toolbox/repositories.mjs";
import { RepositoryPrompt } from "./repository-prompt";
import { RepositoryPreview } from "./repository-preview";
import styles from "./toolbox.module.css";

export const metadata: Metadata = { title: "Caixa de ferramentas | Apogee", robots: { index: false, follow: false } };
const toolboxPath = "/membros/ferramentas";
const skillsCategory = "skills";
const skillsPath = toolboxReturnPath(skillsCategory);
const appsPath = toolboxReturnPath(null, "aplicativos");
const dataCategory = "github-dados-e-apresentacoes";
const searchText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

export default async function MemberToolboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const selected = typeof params.categoria === "string" && params.categoria ? params.categoria : null;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const section = params.secao === "github" || params.secao === "aplicativos" ? params.secao : undefined;
  const repositories = section ? section === "github" : !selected || isRepositoryCategory(selected);
  const skills = !section && selected === skillsCategory;
  const { member, access, categories, tools } = await memberToolbox(selected, section);
  const groups = categories.filter(category => repositories ? isRepositoryCategory(category.slug)
    : !isRepositoryCategory(category.slug) && skills === (category.slug === skillsCategory));
  if (access.allowed && selected && !skills && !groups.some(category => category.slug === selected)) notFound();

  const mode = repositories && typeof params.modo === "string" && repositoryModes.includes(params.modo) ? params.modo : "";
  const terms = searchText(query).split(/\s+/).filter(Boolean);
  const matches = tools.filter(tool => {
    if (repositories) {
      if (!isRepositoryCategory(tool.categorySlug) || !isGitHubRepository(tool.url)) return false;
      if (mode && repositorySetup(tool.conditions).mode !== mode) return false;
    } else if (isRepositoryCategory(tool.categorySlug) || skills !== (tool.categorySlug === skillsCategory)) return false;
    const repositoryKeywords = repositories
      ? [repositoryEditorial(tool.url)?.title, new URL(tool.url).pathname, tool.conditions].join(" ")
      : "";
    const text = searchText([tool.name, tool.description, tool.categoryName, new URL(tool.url).hostname, repositoryKeywords].join(" "));
    return terms.every(term => text.includes(term));
  });
  const visibleGroups = groups.map(category => ({
    category, items: matches.filter(tool => tool.categorySlug === category.slug),
  })).filter(group => group.items.length);
  const noun = repositories ? "projeto" : skills ? "skill" : "aplicativo";
  const sectionPath = repositories ? toolboxPath : skills ? skillsPath : appsPath;
  const filtered = Boolean(query || mode || (selected && !skills));

  return <MemberWorkspace member={member} current="ferramentas"><div data-ap-toolbox="" data-pilot-signal={access.allowed ? undefined : "locked"} className={`${memberStyles.container} ${styles.catalogue}`}>
    <ResourceHeader area="ferramentas" />
    {!access.allowed ? <LockedMemberArea kind="ferramentas" next={toolboxReturnPath(selected, section)} /> : <>
      <nav className={navigation.tabs} aria-label="Seções da Caixa de ferramentas">
        <Link data-pilot-tab="github" href={toolboxPath} aria-current={repositories ? "page" : undefined}>Superpoderes para sua IA</Link>
        <Link data-pilot-tab="skills" href={skillsPath} aria-current={skills ? "page" : undefined}>Skills</Link>
        <Link data-pilot-tab="apps" href={appsPath} aria-current={!skills && !repositories ? "page" : undefined}>Aplicativos</Link>
      </nav>
      {repositories && <section className={styles.repositoryHero} aria-labelledby="repository-intro">
        <h2 id="repository-intro">O que você quer fazer com IA?</h2>
        <p>Monte um painel de vendas, legende um vídeo ou transforme uma ideia em diagrama. Veja o que cada projeto faz e copie o prompt para começar com a sua IA.</p>
      </section>}
      {groups.length > 0 && <form action={toolboxPath} method="get" role="search" aria-label={`Buscar ${noun}s`} className={navigation.filters}>
        <label>Buscar {noun}<span className={navigation.searchInput}><Search size={17} aria-hidden="true" /><input type="search" name="q" defaultValue={query} placeholder={repositories ? "Ex.: dashboard, legendas ou PDF" : "Nome ou tarefa"} maxLength={100} /></span></label>
        {!skills && <input type="hidden" name="secao" value={repositories ? "github" : "aplicativos"} />}
        {skills ? <input type="hidden" name="categoria" value={skillsCategory} /> : <label>{repositories ? "O que você quer fazer?" : "Categoria"}<select name="categoria" defaultValue={selected ?? ""}>
          <option value="">{repositories ? "Todas as tarefas" : "Todas as categorias"}</option>{groups.map(c => <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>)}
        </select></label>}
        {repositories && <label>Como usar<select name="modo" defaultValue={mode}>
          <option value="">Qualquer opção</option>
          {repositoryModes.map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>}
        <button data-ap-button="primary" type="submit">Buscar</button>
        {filtered && matches.length > 0 && <Link href={sectionPath} data-ap-button="secondary">{actionLabels.clearFilters}</Link>}
      </form>}
      {matches.length > 0 ? <>
        <p role="status" className={styles.count}>{matches.length} {noun}{matches.length === 1 ? "" : "s"}{query && ` para “${query}”`}</p>
        {visibleGroups.length > 1 && <details className={styles.index} id="categorias">
          <summary data-ap-disclosure="">Ir para uma categoria ({visibleGroups.length})</summary>
          <nav aria-label="Categorias com resultados">
            {visibleGroups.map(({ category, items }) => <a key={category.slug} href={"#category-" + category.slug}>
              {category.name} <span>{items.length}</span>
            </a>)}
          </nav>
        </details>}
        <div data-pilot-signal="results" data-tool-list={repositories ? "github" : skills ? "skills" : "apps"} className={styles.groups}>{visibleGroups.map(({ category: c, items }, index) => {
          const showcase = repositories && c.slug === dataCategory && !filtered;
          return <details key={c.slug + ":" + filtered} open={filtered || index === 0 || matches.length <= 24}
            className={styles.group}>
            <summary data-ap-disclosure="">
              <h2 data-ap-heading="" id={`category-${c.slug}`} tabIndex={-1}>{c.name} ({items.length})</h2>
            </summary>
            {c.description && <p className={styles.description}>{c.description}</p>}
            <ul className={repositories ? `${styles.repositoryGrid}${showcase ? ` ${styles.showcase}` : ""}` : styles.tools}>{items.map(t => {
              if (repositories) {
                const { mode, details } = repositorySetup(t.conditions);
                const reading = repositoryReadingScope(t) !== null;
                const entry = repositoryEditorial(t.url);
                const featured = showcase && entry?.featured;
                return <li id={`ferramenta-${t.id}`} tabIndex={-1} data-ap-card="" className={styles.repository} data-featured={featured || undefined} key={t.id}>
                  <RepositoryPreview project={t} reading={reading} media={entry?.media} />
                  <div className={styles.repositoryCopy}>
                    <h3 data-ap-heading="">{entry?.title ?? t.name}</h3>
                    <p className={styles.description}>{t.description}</p>
                    {(entry || mode) && <p className={styles.repositoryMeta}>
                      {entry && <span>{t.name}</span>}
                      {mode && <span>{mode}</span>}
                    </p>}
                    <details className={styles.setup}>
                      <summary data-ap-disclosure="">Ver instruções<span className="sr-only"> com {t.name}</span></summary>
                      {reading && details && <p>{details}</p>}
                      {reading
                        ? <p>Para fazer a atividade com ajuda, escolha <strong>Usar na minha IA</strong>. Copie o texto e cole na conversa com sua IA.</p>
                        : <p>Abra sua IA. Clique em <strong>Usar na minha IA</strong>, logo abaixo, e depois em <strong>Copiar prompt</strong>. Cole o texto na conversa com a sua IA.</p>}
                      {!reading && details && <p>{details}</p>}
                    </details>
                  </div>
                  <div className={styles.repositoryActions}>
                    <RepositoryPrompt name={t.name} prompt={repositoryPrompt(t)} reading={reading} />
                    <a data-ap-button="secondary" href={t.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                      Abrir no GitHub <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> {t.name} (abre em nova aba)</span>
                    </a>
                  </div>
                </li>;
              }
              const domain = productDomain(t.url);
              const content = skills ? skillContent(t.description) : null;
              const link = <a data-ap-button="secondary" className={styles.open} href={t.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                {skills ? "Abrir skill" : "Abrir aplicativo"}<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> {t.name} (abre em nova aba)</span>
              </a>;
              return <li id={`ferramenta-${t.id}`} tabIndex={-1} data-ap-card="" className={styles.tool} key={t.id}>
                <div>
                  <div className={styles.domain}>{new URL(t.url).hostname.replace(/^www\./, "")}{content?.prompt && link}</div>
                  <h3 data-ap-heading=""><ProductMark name={t.name} brand={skills ? undefined : toolBrand(t.name, t.url)} fallbackSrc={domain ? `/api/marcas?site=${encodeURIComponent(domain)}` : undefined} />{t.name}</h3>
                  <p className={styles.description}>{content?.example ?? t.description}</p>
                  {content?.prompt && <p className={styles.skillPrompt}><strong>Prompt sugerido</strong> “{content.prompt}”</p>}
                  {t.conditions && <p className={styles.conditions}>{t.conditions}</p>}
                </div>
                {content?.prompt ? <SkillActions name={t.name} prompt={content.prompt} skill={reviewedSkill(t.url)} /> : link}
              </li>;
            })}</ul>
          </details>;
        })}</div>
        {!repositories && <p className={styles.footer}>Os links abrem em uma nova aba. Planos e créditos seguem as condições de cada fornecedor.</p>}
      </> : <section data-pilot-signal="empty" className={styles.empty}>
        <h2 data-ap-heading="">{filtered ? "Nenhum resultado para esses filtros" : repositories ? "Projetos em preparação" : skills ? "Skills em preparação" : "Aplicativos em preparação"}</h2>
        {filtered && <p>Tente outro termo ou escolha outra tarefa.</p>}
        <Link data-ap-button="secondary" href={filtered ? sectionPath : skills || repositories ? appsPath : "/membros"}>{filtered ? actionLabels.clearFilters : skills || repositories ? "Explorar aplicativos" : "Voltar para a comunidade"}</Link>
      </section>}
    </>}
  </div></MemberWorkspace>;
}

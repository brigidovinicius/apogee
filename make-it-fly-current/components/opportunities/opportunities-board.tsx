"use client";
import { actionLabels } from "@/lib/action-labels";
import { OpportunitySearchSuggestions } from "./search-suggestions";
import { trackBehavior } from "@/components/analytics/behavior-client";

import { CalendarSaveProvider, SaveOpportunityButton } from "./save-opportunity";
import type { CalendarSaveState } from "@/lib/opportunities/calendar-save-types";
import { AREAS, displayOpportunityTitle, publicOpportunityPath } from "@/lib/opportunities/discovery";
import { radarCardId, radarCardPrefix, radarCatalogueDetailQuery, radarCatalogueQuery, radarLocationOptOut } from "@/lib/opportunities/navigation";
import { opportunityDetailPath } from "@/lib/opportunities/detail-path";
import { employmentExperienceSummary } from "@/lib/opportunities/employment-experience";
import { interfaceText } from "@/lib/presentation-text.mjs";
import { OpportunityBenefits, OpportunityCosts } from "./opportunity-financials";
import { AdmissionProcessCard } from "./admission-process-card";
import { groupAdmissionProcesses } from "@/lib/opportunities/admission-processes";
import { OpportunityCountdown } from "./opportunity-countdown";
import { OpportunityDates } from "./opportunity-dates";
import { OpportunityAlert } from "./opportunity-alert";
import { ShareButton } from "@/components/site/share-button";
import { LiveCatalogueRefresh } from "./live-refresh";
import Link from "next/link";
import { opportunityIntro } from "@/lib/opportunities/editorial";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Award, FlaskConical, Globe2, Trophy, Wallet, ArrowRight, CalendarDays, LayoutGrid, List, Search, ArrowUpRight, BriefcaseBusiness, ChevronDown, GraduationCap, MapPin, SlidersHorizontal, Ticket, X, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import {
  EMPTY_OPPORTUNITY_FILTERS,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_CATEGORY_PRIORITY,
  primaryOpportunityCategory,
  countActiveOpportunityFilters,
  type EducationLevel,
  filterOpportunities,
  getOpportunityFilterOptions,
  isOpportunityOpen,
  type OpportunityKind,
  type OpportunityFilters,
  type StudentOpportunity,
  dateInBrazil,
  opportunityFiltersFromSearchParams,
  opportunityJobShortcutFilters,
  sanitizeOpportunityFilters,
  setOpportunityFilterSearchParams,
} from "@/lib/opportunities/types";
import type { BrazilianStateCode } from "@/lib/opportunities/location";
import styles from "./opportunities.module.css";

import type { OpportunityPage } from "@/lib/opportunities/catalogue";

const deadlineLabels: Record<NonNullable<OpportunityFilters["deadlineWindow"]>, string> = {
  abertas: "Inscrições abertas",
  "7dias": "Fim em até 7 dias",
  "30dias": "Fim em até 30 dias",
  continuo: "Fluxo contínuo",
  "nao-informado": "Prazo não informado",
};

const benefitLabels: Record<NonNullable<OpportunityFilters["benefit"]>, string> = {
  remunerado: "Com benefício financeiro",
  "nao-remunerado": "Não remunerado",
  premiacao: "Com premiação financeira",
  gratuito: "Gratuito",
};

type OpportunityBoardProps = {
  catalogue?: OpportunityPage;
  calendarSave?: { state: CalendarSaveState; returnTo: string };
  opportunities: readonly StudentOpportunity[];
  management?: boolean;
  editorialFeed?: boolean;
  showCalendarLink?: boolean;
  publicCatalogue?: boolean;
};

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(date.length > 10 ? { hour: "2-digit" as const, minute: "2-digit" as const } : {}),
    timeZone: "America/Sao_Paulo",
  }).format(new Date(date.length > 10 ? date : `${date}T12:00:00Z`));

export function OpportunitiesBoard({ opportunities, management = false, showCalendarLink = false, editorialFeed = false, catalogue, publicCatalogue = false, calendarSave }: OpportunityBoardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const memberControls = pathname === "/membros/oportunidades";
  const searchParams = useSearchParams();
  const linkToCard = !management && (publicCatalogue || memberControls);
  const [listView, setListView] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [updating, startTransition] = useTransition();
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [initialToday] = useState(() => dateInBrazil());
  const [initialNow] = useState(Date.now);
  const today = catalogue?.today ?? initialToday;
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const lastSubmittedValue = useRef<string | null>(null);

  const filterOptions = useMemo(
    () => catalogue?.filterOptions ?? getOpportunityFilterOptions(opportunities, today, initialNow, management),
    [catalogue, opportunities, today, initialNow, management],
  );
  const appliedFilters = useMemo(
    () => catalogue?.filters ?? sanitizeOpportunityFilters(
      opportunityFiltersFromSearchParams(new URLSearchParams(searchParams.toString())),
      filterOptions,
    ),
    [catalogue, filterOptions, searchParams],
  );
  // Keep the latest selections together while the server is still filtering.
  // A completed navigation (including Back) remains the source of truth.
  const [filters, showPendingFilters] = useOptimistic(appliedFilters);
  const appliedQuery = appliedFilters.query ?? "";
  useEffect(() => {
    const field = searchField.current;
    const submitted = lastSubmittedValue.current;
    if (field && (submitted === null || field.value === submitted)) {
      field.value = appliedQuery;
    }
    lastSubmittedValue.current = null;
  }, [appliedQuery]);

  useEffect(() => {
    const hash = window.location.hash;
    if (!linkToCard || !hash.startsWith("#" + radarCardPrefix)) return;
    // Decode the fragment just as the browser does for fragment navigation.
    const targetId = new URLSearchParams("id=" + hash.slice(1)).get("id") ?? "";
    const target = document.getElementById(targetId) ?? document.getElementById("mural-title");
    if (target && (document.activeElement === document.body || document.activeElement === target)) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [linkToCard]);

  const visible = useMemo(
    () => catalogue ? opportunities : filterOpportunities(opportunities, filters, today, editorialFeed, management, initialNow, management),
    [catalogue, filters, opportunities, today, initialNow, editorialFeed, management],
  );
  const grouped = useMemo(() => groupAdmissionProcesses(visible), [visible]);
  // Public/member ranking and pagination are computed on the server.
  // Group before slicing so course options never create duplicates across pages.
  const entries = grouped.entries;
  const total = catalogue?.total ?? grouped.total;
  const activeFilterCount = countActiveOpportunityFilters(filters);
  const selectedCategory = filters.category === "vestibular"
    ? "Ingresso por vestibular"
    : OPPORTUNITY_CATEGORIES.find(({ id }) => id === filters.category)?.label;
  const selectedKind = filters.kind === "Emprego" && filters.workplace === "remote" && filters.brazilJobs
    ? "Empregos remotos para o Brasil"
    : filters.kind;
  const coverage = useMemo(() => {
    if (catalogue) return catalogue.coverage;
    const open = management ? opportunities : opportunities.filter((item) => isOpportunityOpen(item, today, initialNow));
    return { total: groupAdmissionProcesses(open).total, byCategory: Object.fromEntries(
      [...OPPORTUNITY_CATEGORIES.map(({ id }) => [id, groupAdmissionProcesses(filterOpportunities(open, { ...filters, category: id }, today, true, management, initialNow, management)).total]),
        ["vestibular", groupAdmissionProcesses(filterOpportunities(open, { ...filters, category: "vestibular" }, today, true, management, initialNow, management)).total]]),
    };
  }, [catalogue, opportunities, today, initialNow, filters, management]);
  const cityOptions = filters.stateCode
    ? filterOptions.citiesByState[filters.stateCode] ?? []
    : [];

  const updateFilters = (nextFilters: OpportunityFilters) => {
    trackBehavior("filter_apply", "applied");
    setVisibleLimit(24);
    const params = setOpportunityFilterSearchParams(
      new URLSearchParams(searchParams.toString()),
      nextFilters,
    );
    params.delete("pagina");
    const query = params.toString();
    startTransition(() => {
      showPendingFilters(nextFilters);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  };
  const clearFilters = () => {
    if (searchField.current) searchField.current.value = "";
    lastSubmittedValue.current = null;
    updateFilters({ ...EMPTY_OPPORTUNITY_FILTERS });
  };
  const closeFilters = () => {
    setFiltersOpen(false);
    filterButtonRef.current?.focus();
  };

  const focusPanel = () => {
    panelHeading.current?.focus({ preventScroll: true });
    panelHeading.current?.scrollIntoView({ block: "start" });
  };

  useEffect(() => {
    if (filtersOpen) focusPanel();
  }, [filtersOpen]);

  const showResults = () => {
    setFiltersOpen(false);
    requestAnimationFrame(() => {
      resultsRef.current?.focus({ preventScroll: true });
      resultsRef.current?.scrollIntoView({ block: "start" });
    });
  };

  // Keep pagination native: Next.js can append the fragment again when reusing a cached route.
  const pageHref = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (page > 1) params.set("pagina", String(page)); else params.delete("pagina");
    return `${pathname}${params.size ? `?${params}` : ""}#mural-title`;
  };

  const locationRanking = catalogue?.locationRanking;
  const locationHref = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("pagina");
    if (locationRanking === "applied") params.set(radarLocationOptOut, "off");
    else params.delete(radarLocationOptOut);
    return `${pathname}${radarCatalogueQuery(params)}#mural-title`;
  };

  const locationNotice = locationRanking && <p className={styles.locationRanking}>
    {locationRanking === "applied" ? <>
      Eventos na sua região recebem destaque com base na localização aproximada do IP.{" "}
      <a href="https://db-ip.com" rel="noreferrer">Dados de localização por DB-IP</a>.{" "}
      <Link href={locationHref()} prefetch={false}>Ver sem usar localização</Link>
    </> : <>
      Ordenação sem localização por IP.{" "}
      <Link href={locationHref()} prefetch={false}>Usar localização aproximada</Link>
    </>}
  </p>;

  const quickFilters = <>
    <nav className={styles.categoryNavigation} aria-label="Categorias de oportunidades">
      <button type="button" data-ap-chip="" aria-pressed={!filters.category}
        className={!filters.category ? styles.activeCategory : undefined}
        onClick={() => updateFilters({ ...filters, category: null })}>Todas</button>
      {[...OPPORTUNITY_CATEGORIES].sort((a, b) => OPPORTUNITY_CATEGORY_PRIORITY.indexOf(a.id) - OPPORTUNITY_CATEGORY_PRIORITY.indexOf(b.id)).map(({ id, label }) => (
        <button key={id} type="button" data-ap-chip="" aria-pressed={filters.category === id}
          className={filters.category === id ? styles.activeCategory : undefined}
          onClick={() => updateFilters({ ...filters, category: id })}>
          {label} <span>({coverage.byCategory[id]})</span>
        </button>
      ))}
      <button type="button" data-ap-chip="" aria-pressed={filters.category === "vestibular"}
        className={filters.category === "vestibular" ? styles.activeCategory : undefined}
        onClick={() => updateFilters({ ...filters, category: "vestibular" })}>
        Ingresso por vestibular <span>({coverage.byCategory.vestibular})</span>
      </button>
    </nav>

    <div className={styles.jobShortcuts} role="group" aria-label="Filtros rápidos de empregos">
      <button type="button" data-ap-chip="" aria-pressed={!filters.kind && !filters.workplace && !filters.brazilJobs}
        onClick={() => updateFilters(opportunityJobShortcutFilters(filters, "all"))}>Todos os tipos</button>
      <button type="button" data-ap-chip="" aria-pressed={filters.kind === "Emprego" && !filters.workplace && !filters.brazilJobs}
        onClick={() => updateFilters(opportunityJobShortcutFilters(filters, "jobs"))}>Empregos</button>
      <button type="button" data-ap-chip="" aria-pressed={filters.kind === "Emprego" && filters.workplace === "remote" && filters.brazilJobs === true}
        onClick={() => updateFilters(opportunityJobShortcutFilters(filters, "remote-brazil"))}>Empregos remotos para o Brasil</button>
    </div>
  </>;

  const cards = entries.slice(0, visibleLimit).map((entry) => {
    const anchorId = linkToCard ? radarCardId(entry.id) : undefined;
    const params = new URLSearchParams(management ? undefined : searchParams.toString());
    if (linkToCard) {
      params.delete("origem");
      params.delete("cartao");
      if (anchorId) params.set("cartao", entry.id);
    }
    const detailHref = (item: StudentOpportunity) => publicCatalogue
      ? publicOpportunityPath(item) + radarCatalogueDetailQuery(params)
      : opportunityDetailPath(item.id, params);
    return entry.type === "admission"
      ? <AdmissionProcessCard key={entry.id} group={entry.group} anchorId={anchorId} management={management} detailHref={detailHref} publicCatalogue={publicCatalogue} />
      : <OpportunityCard key={entry.id} opportunity={entry.opportunity} anchorId={anchorId} management={management}
          detailHref={detailHref(entry.opportunity)} detailLabel={publicCatalogue ? "Ver resumo" : undefined} />;
  });

  return (
    <section data-ap-radar-board={management ? undefined : ""} className={memberControls ? `${styles.board} ${styles.memberBoard}` : styles.board} data-public-catalogue={publicCatalogue || undefined} aria-labelledby="mural-title">
      <LiveCatalogueRefresh />
      <div className={linkToCard ? styles.finder : undefined}>
      <div className={styles.boardHeading}>
        <div>
          {!publicCatalogue && !memberControls && <p className={styles.kicker}>Catálogo de oportunidades</p>}
          <h2 data-ap-title="" id="mural-title" tabIndex={-1}>{publicCatalogue ? "Buscar no Radar" : memberControls ? "Buscar oportunidades" : "Explore o Radar"}</h2>
        </div>
        <p className={styles.count} aria-live="polite">
          {updating ? "Atualizando resultados…" : `${total.toLocaleString("pt-BR")} ${total === 1 ? "oportunidade visível" : "oportunidades visíveis"}`}
        </p>
      </div>
      {management ? <p className={styles.coverageProgress}>
        Cobertura do Radar: {coverage.total.toLocaleString("pt-BR")} de 1.000 oportunidades vigentes verificadas.
      </p> : null}

      {!memberControls && locationNotice}

      <div className={styles.searchBar}>
          <form className={styles.locationField} role="search" aria-labelledby="mural-title" onSubmit={(event) => {
            event.preventDefault();
            const query = String(new FormData(event.currentTarget).get("busca") ?? "");
            lastSubmittedValue.current = query;
            updateFilters({ ...filters, query: query.trim().slice(0, 100) || null });
          }}>
            <label htmlFor="opportunity-query">Buscar oportunidade, emprego ou instituição</label>
            {linkToCard && <Search size={20} aria-hidden className={styles.searchIcon} />}
            <input ref={searchField} id="opportunity-query" name="busca" type="search" maxLength={100} list="opportunity-search-suggestions" defaultValue={appliedQuery} placeholder={linkToCard ? "Ex.: IA, bolsas" : "Ex.: IA"} autoComplete="off" />
            <OpportunitySearchSuggestions id="opportunity-search-suggestions" />
            <button data-ap-button="primary" type="submit">Buscar</button>
          </form>
      </div>

      {publicCatalogue || memberControls ? <details className={styles.quickFilters}>
        <summary data-ap-button="secondary">{["Categorias e tipos", selectedCategory, selectedKind].filter(Boolean).join(" · ")}</summary>
        {quickFilters}
      </details> : quickFilters}

      <div className={styles.filterToolbar}>
        <button
          ref={filterButtonRef}
          type="button"
          data-ap-button="secondary" className={styles.filterTrigger}
          aria-expanded={filtersOpen}
          aria-controls="opportunity-filter-panel"
          aria-label={`${filtersOpen ? "Fechar" : "Abrir"} filtros de oportunidades${
            activeFilterCount === 0
              ? ""
              : `, ${activeFilterCount} ${activeFilterCount === 1 ? "ativo" : "ativos"}`
          }`}
          onClick={() => setFiltersOpen((open) => !open)}
          onKeyDown={(event) => {
            if (filtersOpen && event.key === "Escape") closeFilters();
          }}
        >
          <SlidersHorizontal size={17} aria-hidden />
          <span>Filtros</span>
          {activeFilterCount > 0 ? (
            <span className={styles.filterBadge} aria-hidden="true">
              {activeFilterCount}
            </span>
          ) : null}
        </button>
        {showCalendarLink && (
          <div className={styles.catalogueLinks}>
            <Link href="/calendarios"><CalendarDays size={16} aria-hidden />Ver calendários</Link>
            <Link href="/competicoes">Competições</Link>
          </div>
        )}
        <p className={styles.filterSummary}>
          {activeFilterCount === 0
            ? editorialFeed ? "Experiências extracurriculares primeiro" : "Mostrando oportunidades disponíveis"
            : `${activeFilterCount} ${activeFilterCount === 1 ? "filtro ativo" : "filtros ativos"}`}
        </p>
      </div>

      </div>
      <div
        data-ap-panel="" id="opportunity-filter-panel"
        className={styles.filterPanel}
        role="region"
        aria-labelledby="opportunity-filter-title"
        hidden={!filtersOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape") closeFilters();
        }}
      >
        <div className={styles.filterPanelHeader}>
          <div>
            <h3 id="opportunity-filter-title" ref={panelHeading} tabIndex={-1}>Filtrar oportunidades</h3>
            <p className={styles.filterPanelDescription}>
              Os resultados são atualizados a cada escolha.
            </p>
          </div>
          <button
            type="button"
            data-ap-button="secondary" data-ap-icon-only="" className={styles.filterClose}
            aria-label="Fechar painel de filtros"
            onClick={closeFilters}
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className={styles.filterFields}>
          <div className={styles.locationField}><label htmlFor="opportunity-area">Área de interesse</label>
            <select id="opportunity-area" aria-describedby="opportunity-area-hint" value={filters.area ?? ""} onChange={event => updateFilters({ ...filters, area: event.target.value as OpportunityFilters["area"] || null })}>
              <option value="">Todas</option>
              {Object.entries(AREAS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <span id="opportunity-area-hint" className={styles.fieldHint}>
              {filters.area ? `Área selecionada · ${AREAS[filters.area]}` : "Apenas áreas identificadas na fonte."}
            </span>
          </div>
          <div className={styles.locationField}>
            <label htmlFor="opportunity-deadline">Prazo e inscrições</label>
            <select id="opportunity-deadline" aria-describedby={filters.deadlineWindow ? "opportunity-deadline-hint" : undefined} value={filters.deadlineWindow ?? ""} onChange={event => updateFilters({ ...filters, deadlineWindow: event.target.value as OpportunityFilters["deadlineWindow"] || null })}>
              <option value="">Todos</option>
              {Object.entries(deadlineLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {filters.deadlineWindow && <span id="opportunity-deadline-hint" className={styles.fieldHint}>
              Prazo selecionado · {deadlineLabels[filters.deadlineWindow]}
            </span>}
          </div>
        </div>
        <div className={styles.filterSections}>
          {(filterOptions.kinds.length > 0 || filterOptions.levels.length > 0) && (
            <FilterSection label="Modalidade e formação" icon={GraduationCap} selections={[filters.kind, filters.level]}>
              {filterOptions.kinds.length > 0 ? (
                <FilterGroup<OpportunityKind>
                  label="Modalidade"
                  options={filterOptions.kinds}
                  value={filters.kind}
                  onChange={(kind) => updateFilters({ ...filters, kind })}
                />
              ) : null}
              {filterOptions.levels.length > 0 ? (
                <FilterGroup<EducationLevel>
                  label="Formação"
                  options={filterOptions.levels}
                  value={filters.level}
                  onChange={(level) => updateFilters({ ...filters, level })}
                />
              ) : null}
            </FilterSection>
          )}
          <FilterSection label="Formato e benefícios" icon={Ticket} selections={[filters.format, filters.benefit]}>
            <div className={styles.locationField}>
              <label htmlFor="opportunity-format">Formato confirmado</label>
              <select id="opportunity-format" value={filters.format ?? ""} onChange={event => updateFilters({ ...filters, format: event.target.value as OpportunityFilters["format"] || null })}>
                <option value="">Todos os formatos</option><option value="online">Online</option><option value="presencial">Presencial</option><option value="hibrido">Híbrido</option>
              </select>
            </div>
            <div className={styles.locationField}>
              <label htmlFor="opportunity-benefit">Benefício ou participação confirmados</label>
              <select id="opportunity-benefit" aria-describedby="opportunity-benefit-hint" value={filters.benefit ?? ""} onChange={event => updateFilters({ ...filters, benefit: event.target.value as OpportunityFilters["benefit"] || null })}>
                <option value="">Todas as condições</option>
                {Object.entries(benefitLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <span id="opportunity-benefit-hint" className={styles.fieldHint}>
                {filters.benefit ? "Seleção · " + benefitLabels[filters.benefit] + ". " : ""}
                Condições não informadas ficam fora destes filtros específicos.
              </span>
            </div>
          </FilterSection>
          <FilterSection label="Localização" icon={MapPin} selections={[filters.scope, filters.stateCode, filters.cityName]}>
            <div className={styles.locationField}>
              <label htmlFor="opportunity-scope">Abrangência</label>
              <select id="opportunity-scope" value={filters.scope ?? ""} onChange={event => updateFilters({ ...filters, scope: event.target.value === "nacional" ? "nacional" : null })}>
                <option value="">Local e nacional</option><option value="nacional">Nacional</option>
              </select>
            </div>
            {filterOptions.states.length > 0 && (
              <>
                <div className={styles.locationField}>
                  <label htmlFor="opportunity-state">Estado/UF</label>
                  <select
                    id="opportunity-state"
                    value={filters.stateCode ?? ""}
                    aria-controls="opportunity-results opportunity-city"
                    onChange={(event) => updateFilters({
                      ...filters,
                      stateCode: (event.target.value || null) as BrazilianStateCode | null,
                      cityName: null,
                    })}
                  >
                    <option value="">Todos os estados</option>
                    {filterOptions.states.map((stateCode) => (
                      <option key={stateCode} value={stateCode}>{stateCode}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.locationField}>
                  <label htmlFor="opportunity-city">Cidade</label>
                  <select
                    id="opportunity-city"
                    value={filters.cityName ?? ""}
                    disabled={!filters.stateCode || cityOptions.length === 0}
                    aria-controls="opportunity-results"
                    aria-describedby="opportunity-city-hint"
                    onChange={(event) => updateFilters({
                      ...filters,
                      cityName: event.target.value || null,
                    })}
                  >
                    <option value="">Todas as cidades</option>
                    {cityOptions.map((cityName) => (
                      <option key={`${filters.stateCode}-${cityName}`} value={cityName}>{cityName}</option>
                    ))}
                  </select>
                  <span id="opportunity-city-hint" className={styles.fieldHint}>
                    {!filters.stateCode
                      ? "Selecione uma UF para escolher a cidade."
                      : filters.cityName
                        ? `Busca em ${filters.cityName} · ${filters.stateCode}`
                        : cityOptions.length > 0
                          ? `Todas as cidades de ${filters.stateCode} incluídas.`
                          : `Nenhuma cidade disponível em ${filters.stateCode}.`}
                  </span>
                </div>
              </>
            )}
            <p className={styles.locationHint}>Programas nacionais aparecem como Brasil, mesmo ao filtrar por estado ou cidade.</p>
          </FilterSection>
          <FilterSection label="Empregos" icon={BriefcaseBusiness} selections={[filters.workplace, filters.brazilJobs]}>
            <div className={styles.locationField}>
              <label htmlFor="opportunity-workplace">Modalidade de emprego</label>
              <select id="opportunity-workplace" value={filters.workplace ?? ""} onChange={event => updateFilters({ ...filters, workplace: event.target.value as OpportunityFilters["workplace"] || null })}>
                <option value="">Todas</option><option value="remote">Remoto</option><option value="hybrid">Híbrido</option><option value="onsite">Presencial</option>
              </select>
              <label><input type="checkbox" checked={filters.brazilJobs === true} onChange={event => updateFilters({ ...filters, brazilJobs: event.target.checked })} /> Empregos que aceitam residentes no Brasil</label>
            </div>
          </FilterSection>
        </div>

        {!updating && total === 0 && (
          <p className={styles.filterPanelDescription}>
            {activeFilterCount ? "Nenhum resultado. Remova um filtro ou limpe todos." : "Nenhuma oportunidade disponível."}
          </p>
        )}
        <div className={styles.filterPanelFooter}>
          <button
            type="button"
            data-ap-button="secondary" className={styles.clearFilters}
            disabled={activeFilterCount === 0}
            onClick={() => {
              clearFilters();
              focusPanel();
            }}
          >
            {actionLabels.clearFilters}
          </button>
          <button type="button" data-ap-button="primary" onClick={showResults}
            aria-controls="opportunity-results" disabled={updating}>
            {updating ? "Atualizando…" : total === 0 ? "Ver resultados" : `Ver ${total.toLocaleString("pt-BR")} ${total === 1 ? "resultado" : "resultados"}`}
          </button>
        </div>
      </div>

      {!management && !editorialFeed ? <p className={styles.previewCount}><Link href="/membros/entrar?next=%2Fmembros%2Foportunidades">Entre na comunidade para continuar explorando o Radar.</Link></p> : null}
      {memberControls && locationNotice}
      {linkToCard && total > 0 && <div className={styles.presentation}>
        <h3>Oportunidades</h3>
        <div role="group" aria-label="Visualização dos resultados">
          <button type="button" data-ap-button="secondary" data-ap-icon-only="" aria-label="Exibir em grade" title="Exibir em grade"
            aria-pressed={!listView} onClick={() => setListView(false)}><LayoutGrid size={18} aria-hidden /></button>
          <button type="button" data-ap-button="secondary" data-ap-icon-only="" aria-label="Exibir em lista" title="Exibir em lista"
            aria-pressed={listView} onClick={() => setListView(true)}><List size={19} aria-hidden /></button>
        </div>
      </div>}
      <div id="opportunity-results" ref={resultsRef} className={styles.results} tabIndex={-1} role="region"
        aria-label="Resultados do Radar" aria-busy={updating || undefined}>
      {entries.length > 0 ? (
        <div className={styles.grid} data-list={listView || undefined}>
          {calendarSave ? <CalendarSaveProvider key={JSON.stringify(calendarSave)} {...calendarSave}>
            {cards}
          </CalendarSaveProvider> : cards}
        </div>
      ) : total === 0 ? (
        <div className={styles.empty} role="status">

          <h3>
            {filters.query
              ? "Nenhuma oportunidade encontrada para sua busca."
              : activeFilterCount > 0
              ? "Nenhuma oportunidade com estes filtros."
              : "Nenhuma oportunidade aberta no momento."}
          </h3>
          {filters.query && <p>Tente outro nome, tema ou instituição.</p>}
          {filters.query && activeFilterCount > 1 ? <button data-ap-button="secondary" type="button" onClick={() => updateFilters({ ...EMPTY_OPPORTUNITY_FILTERS, query: filters.query })}>
            Buscar em todas as categorias e locais
          </button> : null}
          {filters.query ? <p><Link data-ap-button="secondary" href={`/calendarios/eventos?${new URLSearchParams({ busca: filters.query })}`}>Buscar próximas etapas no calendário de eventos</Link></p> : null}
          {activeFilterCount > 0 ? (
            <button type="button" data-ap-button="secondary" onClick={clearFilters}>
              {actionLabels.clearFilters}
            </button>
          ) : null}
        </div>
      ) : null}
      </div>
      {catalogue && catalogue.pageCount > 1 ? <nav className={styles.pagination} aria-label="Páginas do Radar">
        {catalogue.page > 1 ? <a data-ap-button="secondary" className={styles.loadMore} href={pageHref(catalogue.page - 1)}>Página anterior</a> : null}
        <span>Página {catalogue.page} de {catalogue.pageCount}</span>
        {catalogue.page < catalogue.pageCount ? <a data-ap-button="secondary" className={styles.loadMore} href={pageHref(catalogue.page + 1)}>Próxima página</a> : null}
      </nav> : !catalogue && entries.length > visibleLimit ? <button data-ap-button="secondary" type="button" className={styles.loadMore}
        onClick={() => setVisibleLimit((limit) => limit + 24)}>
        Mostrar mais oportunidades ({Math.min(entries.length - visibleLimit, 24)} próximas)
      </button> : null}
    </section>
  );
}

const categoryIcons: Record<string, React.ReactNode> = {
  formacao: <GraduationCap size={16} aria-hidden />,
  bolsas: <Wallet size={16} aria-hidden />,
  intercambios: <Globe2 size={16} aria-hidden />,
  competicoes: <Trophy size={16} aria-hidden />,
  pesquisa: <FlaskConical size={16} aria-hidden />,
  carreira: <BriefcaseBusiness size={16} aria-hidden />,
  eventos: <Ticket size={16} aria-hidden />,
};

export function OpportunityCard({ opportunity, anchorId, management = false, detailed = management, detailHref, detailLabel = "Ver detalhes", showTitle = true, recommendation }: {
  opportunity: StudentOpportunity;
  anchorId?: string;
  management?: boolean;
  detailed?: boolean;
  detailHref?: string;
  detailLabel?: string;
  showTitle?: boolean;
  recommendation?: React.ReactNode;

}) {
  const category = primaryOpportunityCategory(opportunity);
  const actionLabel = detailed ? "Ver página oficial e inscrição" : detailLabel;
  const titleId = anchorId && showTitle ? "title-" + anchorId : undefined;
  return (
    <article data-ap-card="" data-radar-item={management ? undefined : detailed ? "detail" : "summary"} id={anchorId} tabIndex={anchorId ? -1 : undefined} aria-labelledby={titleId} className={`${styles.card} ${detailed ? styles.detailedCard : ""}`}>
      <div className={styles.cardTopline}>
        <span className={styles.kind}>{!management && (categoryIcons[category ?? ""] ?? <Award size={16} aria-hidden />)}{OPPORTUNITY_CATEGORIES.find(item => item.id === category)?.label ?? opportunity.kind}{opportunity.opportunityStatus === "upcoming" ? " · Em breve" : ""}</span>
        <span>{opportunity.kind === "Emprego" ? "Emprego" : opportunityIntro(opportunity)?.audience ?? opportunity.level}</span>
      </div>
      <div className={styles.cardMain}>
        <p className={styles.organization} title={interfaceText(opportunity.organization)}>{interfaceText(opportunity.organization)}</p>
        {showTitle && <h3 id={titleId}>{interfaceText(displayOpportunityTitle(opportunity.title))}</h3>}
        {recommendation}
        <OpportunityBenefits opportunity={opportunity} />
        {detailed && <p className={styles.summary}>{interfaceText(opportunity.summary)}</p>}
      </div>
      <dl className={styles.details}>
        {!/^(?:não informado|não informada)/iu.test(opportunity.location) && <div>
          <dt>{!management && <MapPin size={15} aria-hidden />}Localização</dt>
          <dd>{interfaceText(opportunity.location)}</dd>
        </div>}
      </dl>
      {opportunity.employment && <p>Trabalho remoto · residentes no Brasil aceitos</p>}
      {detailed && opportunity.employment && <dl className={styles.details}>
        <div><dt>Experiência anunciada</dt><dd>{employmentExperienceSummary(opportunity.employment.experienceYears, opportunity.eligibility)}</dd></div>
        <div><dt>Vínculo anunciado</dt><dd>{opportunity.employment.employmentType ?? "Não informado"}</dd></div>
        <div><dt>Viagens e presença no cliente</dt><dd>{opportunity.employment.travelText ?? "Não informado na fonte oficial"}</dd></div>
      </dl>}
      {detailed ? <details className={styles.cardDisclosure} open>
        <summary data-ap-button="secondary">Requisitos e condições</summary>
        <dl className={styles.details}>
        <div>
          <dt>Para quem</dt>
          <dd>{interfaceText(opportunity.eligibility)}</dd>
        </div>
          <OpportunityCosts opportunity={opportunity} />
        </dl>
      </details> : null}
      <div className={styles.launchWindow}>
        <OpportunityDates opportunity={opportunity} detailed={detailed} />
      </div>
      <OpportunityCountdown opportunity={opportunity} />
      {detailed && isOpportunityOpen(opportunity) ? <OpportunityAlert id={opportunity.id} title={opportunity.title} available={opportunity.alertsAvailable === true}/> : null}
      <p className={styles.verifiedAt}>{opportunity.verificationMethod === "admin" ? "Atualizado pela equipe" : "Fonte consultada"} em <time dateTime={opportunity.verificationTimestamp ?? opportunity.verifiedAt} title="Horário de Brasília">{formatDate(opportunity.verificationTimestamp ?? opportunity.verifiedAt)}</time></p>
      <div className={styles.cardFooter} data-ap-card-actions="">
        <Link
          href={detailed ? opportunity.officialUrl : detailHref ?? opportunityDetailPath(opportunity.id)}
          data-behavior-action={detailed ? "official_link" : undefined}
          prefetch={false}
          data-ap-button="primary" className={`${styles.externalLink} ${styles.detailButton}`}
          target={detailed ? "_blank" : undefined}
          rel={detailed ? "noopener noreferrer" : undefined}
          aria-label={`${actionLabel}: ${interfaceText(displayOpportunityTitle(opportunity.title))}`}
        >
          {actionLabel}{detailed ? <ArrowUpRight size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden />}
        </Link>
        {!management&&!detailed&&<SaveOpportunityButton id={opportunity.id} title={opportunity.title} compact />}
        <ShareButton title={interfaceText(displayOpportunityTitle(opportunity.title))} path={publicOpportunityPath(opportunity)} compact iconOnly={!management && !detailed} />
      </div>
      {management ? <Link data-ap-button="secondary" aria-label={"Editar ou excluir · " + interfaceText(displayOpportunityTitle(opportunity.title))} className={styles.externalLink} href={`/admin/radar?editar=${encodeURIComponent(opportunity.id.replace(/^radar-/, ""))}`}>Editar ou excluir</Link> : null}
    </article>
  );
}

function FilterSection({ label, icon: Icon, selections, children }: {
  label: string;
  icon: LucideIcon;
  selections: (string | boolean | null | undefined)[];
  children: React.ReactNode;
}) {
  const count = selections.filter(Boolean).length;
  return (
    <details className={styles.filterSection}>
      <summary data-ap-disclosure="">
        <Icon size={18} aria-hidden />
        <span>{label}</span>
        {count > 0 && <span className={styles.filterSelection}>{count} {count === 1 ? "ativo" : "ativos"}</span>}
        <ChevronDown size={18} aria-hidden />
      </summary>
      <div className={styles.filterFields}>{children}</div>
    </details>
  );
}

type FilterGroupProps<T extends string> = {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T | null) => void;
};

function FilterGroup<T extends string>({ label, options, value, onChange }: FilterGroupProps<T>) {
  return (
    <fieldset className={styles.filterFieldset}>
      <legend>{label}</legend>
      <div className={styles.filterGroup}>
        <button data-ap-chip=""
          type="button"
          className={value === null ? styles.selected : undefined}
          aria-label={`${label}: Todas`}
          aria-pressed={value === null}
          aria-controls="opportunity-results"
          onClick={() => onChange(null)}
        >
          Todas
        </button>
        {options.map((option) => (
          <button data-ap-chip=""
            key={option}
            type="button"
            className={value === option ? styles.selected : undefined}
            aria-label={`${label}: ${option}`}
            aria-pressed={value === option}
            aria-controls="opportunity-results"
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

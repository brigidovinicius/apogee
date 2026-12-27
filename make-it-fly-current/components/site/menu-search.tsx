"use client";

import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import styles from "./menu-search.module.css";

type Destination = { label: string; href: string; current?: boolean };

const alternatives: Readonly<Record<string, string>> = {
  "/membros/assinatura": "fatura pagamento cobrança renovar plano cancelar recibo",
  "/membros/suporte": "senha ajuda acesso contato",
  "/membros/trilha/implementacao": "aulas cursos capítulos equipe IA",
  "/membros/trilha/aprendizagem": "aulas cursos fundamentos IA",
  "/membros/notificacoes/preferencias": "e-mail emails avisos alertas",
  "/membros/oportunidades/preferencias": "filtros localização recomendações para você",
  "/membros/perfil/radar": "temas personalização",
  "/membros/ferramentas": "skills aplicativos projetos",
  "/membros/meu-calendario": "agenda prazos google",
  "/admin/eventos/fotos": "álbuns upload imagens",
  "/gerenciar-galeria": "fotos imagens make it fly",
  "/admin/assinaturas": "fatura cobrança pagamentos",
  "/admin/usuarios": "membros pessoas",
  "/admin/posts": "artigo publicações",
  "/admin/comportamento": "métricas indicadores",
};

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

// Items come from the same permission-filtered list as the rendered navigation.
export function MenuSearch({ items, children, onSelect }: {
  items: readonly Destination[];
  children: ReactNode;
  onSelect?: () => void;
}) {
  const [value, setValue] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const query = normalize(value);
  const words = query.split(/\s+/);
  const matches = query ? items.filter(item => words.every(word => normalize(item.label + " " + (alternatives[item.href] ?? "")).includes(word))) : [];
  function reset() {
    setValue("");
    field.current?.focus();
  }

  return <div className={styles.directory} onKeyDown={event => {
    if (event.key === "Escape" && value && !event.nativeEvent.isComposing) {
      event.stopPropagation();
      event.preventDefault();
      reset();
    }
  }}>
    <div className={styles.field} role="search" aria-label="Seções do menu">
      <Search size={17} aria-hidden="true" />
      <input ref={field} type="text" inputMode="search" autoComplete="off" spellCheck={false}
        placeholder="Buscar no menu" aria-label="Buscar no menu" maxLength={80} value={value}
        onChange={event => setValue(event.target.value)}
        onKeyDown={event => {
          if (!matches.length || event.nativeEvent.isComposing) return;
          const first = results.current?.querySelector("a");
          if (event.key === "ArrowDown") { event.preventDefault(); first?.focus(); }
          if (event.key === "Enter" && matches.length === 1) { event.preventDefault(); first?.click(); }
        }} />
      {value && <button type="button" data-ap-button="secondary" data-ap-icon-only="" aria-label="Limpar busca do menu" onClick={reset}><X size={16} aria-hidden="true" /></button>}
    </div>
    <p role="status" className={styles.status}>{query && (matches.length === 0 ? "Nenhuma seção encontrada." :
      matches.length === 1 ? "1 seção encontrada" : matches.length + " seções encontradas")}</p>
    {query ? <div className={styles.results} ref={results}>
      {matches.map(item => <Link href={item.href} key={item.href} aria-current={item.current ? "page" : undefined}
        prefetch={false} onNavigate={() => { setValue(""); onSelect?.(); }}>
        <ArrowRight size={17} aria-hidden="true" />{item.label}
      </Link>)}
    </div> : children}
  </div>;
}

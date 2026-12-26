import { CalendarDays, Compass, FolderHeart, Heart, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { RADAR_FOR_YOU } from "@/lib/opportunities/radar-preferences";
import styles from "./radar-tabs.module.css";

export function RadarTabs({ current, calendar, collections }: {
  current: "catalogue" | "for-you"; calendar?: boolean; collections?: boolean;
}) {
  return <nav className={styles.tabs} aria-label="Seus recursos do Radar">
    <Link href={RADAR_FOR_YOU} aria-current={current === "for-you" ? "page" : undefined}>
      <Compass size={18} aria-hidden />Para você
    </Link>
    <Link href="/membros/oportunidades" aria-current={current === "catalogue" ? "page" : undefined}>
      <LayoutGrid size={18} aria-hidden />Catálogo
    </Link>
    {calendar && <Link href="/membros/meu-calendario"><CalendarDays size={18} aria-hidden />Meu calendário</Link>}
    {collections && <Link href="/membros/colecoes"><FolderHeart size={18} aria-hidden />Minhas coleções</Link>}
    <Link href="/membros/minha-atividade"><Heart size={18} aria-hidden />Favoritos e participações</Link>
  </nav>;
}

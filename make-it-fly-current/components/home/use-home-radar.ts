"use client";

import { useCallback, useEffect, useState } from "react";
import { selectHomeOpportunities, type HomeOpportunityCategory } from "@/lib/home-opportunities";
import type { StudentOpportunity } from "@/lib/opportunities/types";

export const homeRadarCategories: ReadonlyArray<{ id: HomeOpportunityCategory; label: string; href: string }> = [
  { id: "all", label: "Em destaque", href: "/oportunidades" },
  { id: "competicoes", label: "Competições e hackathons", href: "/oportunidades?categoria=competicoes" },
  { id: "eventos", label: "Eventos e comunidades", href: "/oportunidades?categoria=eventos" },
];

export function useHomeRadar(opportunities: readonly StudentOpportunity[], capturedAt: string, limit: number) {
  const [category, setCategory] = useState<HomeOpportunityCategory>("all");
  // The first client render must use the same timestamp as the server.
  const [now, setNow] = useState(() => new Date(capturedAt));
  const refreshTime = useCallback(() => setNow(new Date()), []);

  useEffect(() => {
    const timer = window.setInterval(refreshTime, 30_000);
    document.addEventListener("visibilitychange", refreshTime);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshTime);
    };
  }, [refreshTime]);

  const visible = selectHomeOpportunities(opportunities, now, category, limit);
  return { category, setCategory, visible, refreshTime };
}

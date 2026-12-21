"use client";

import type { ReactNode } from "react";
import { flushJourneyEvents, trackJourney } from "@/components/analytics/journey-client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { rememberAttribution } from "./application-client";

export function ApplicationLink({ children, className }: { children: ReactNode; className?: string }) {
  return <Link data-ap-button="primary" href="/makeitfly/participar" className={className} onClick={(event) => {
    rememberAttribution();
    const section = event.currentTarget.closest<HTMLElement>("[data-flight-section][id]");
    trackJourney("cta_click", section?.id || "topbar");
    void flushJourneyEvents();
  }} prefetch={false}>{children}<ArrowUpRight size={18} aria-hidden="true" /></Link>;
}

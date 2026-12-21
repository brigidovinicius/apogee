"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { areaForPath, usesApogeeDesign } from "./design-scope.mjs";
import styles from "./apogee-design-system.module.css";

// Keep the styles and their theme on the routes that render the Apogee interface.
type Identity = "home" | "community" | "radar" | "members";

export function ApogeeInterface({ children, editorial = false, area, identity, theme = "sistema" }: { children: ReactNode; editorial?: boolean; area?: string; identity?: Identity; theme?: "sistema" | "escuro" | "claro" }) {
  return <div className={editorial ? styles.interface : styles.scope} data-ap-interface="" data-ap-art={area} data-ap-identity={identity} data-ap-theme={theme} data-apogee-design={editorial ? undefined : true}>
    <link id="ap-foundations" rel="stylesheet" href="/design-system/apogee.css" precedence="apogee" />
    <link id="ap-interface" rel="stylesheet" href="/design-system/interface.css" precedence="apogee" />
    {identity ? <link id="ap-identity" rel="stylesheet" href="/design-system/identidade.css" precedence="apogee-identity" /> : null}
    {children}
  </div>;
}

export function ApogeeDesignSystem({ children, signedIn = false }: { children: ReactNode; signedIn?: boolean }) {
  const pathname = usePathname();
  if (!usesApogeeDesign(pathname)) return children;
  const memberRoute = pathname === "/membros" || pathname.startsWith("/membros/");
  const identity = pathname === "/" ? "home"
    : pathname === "/membros/oportunidades" ? "radar"
    : signedIn && memberRoute ? "members"
    : undefined;
  return <ApogeeInterface area={areaForPath(pathname)} identity={identity}>{children}</ApogeeInterface>;
}

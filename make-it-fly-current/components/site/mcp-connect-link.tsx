"use client";

import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";

const McpEnabledContext = createContext(false);

export function McpAvailabilityProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <McpEnabledContext.Provider value={enabled}>{children}</McpEnabledContext.Provider>;
}

export function McpConnectLink({ className, provider, label, listItem = false }: { className?: string; provider?: "chatgpt" | "claude"; label?: string; listItem?: boolean }) {
  if (!useContext(McpEnabledContext)) return null;
  const link = <Link className={className} href={`/membros/integracoes/mcp${provider === "claude" ? "?provedor=claude#claude" : ""}`} prefetch={false}>{label ?? `Incluir no meu ${provider === "claude" ? "Claude" : "ChatGPT"}`}</Link>;
  return listItem ? <li>{link}</li> : link;
}

export function McpConnectionStrip({ className }: { className: string }) {
  if (!useContext(McpEnabledContext)) return null;
  return <nav id="integracoes-ia" className={className} aria-label="Integrações da Apogee"><span>Use sua conta Apogee para consultar o Radar na sua IA.</span>
    <McpConnectLink label="Conectar ao ChatGPT" provider="chatgpt" /><McpConnectLink label="Conectar ao Claude" provider="claude" />
  </nav>;
}

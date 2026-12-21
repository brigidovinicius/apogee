"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";

const McpEnabledContext = createContext(false);

export function McpAvailabilityProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <McpEnabledContext.Provider value={enabled}>{children}</McpEnabledContext.Provider>;
}

export function McpConnectLink({ className, provider, label, listItem = false }: { className?: string; provider?: "chatgpt" | "claude"; label?: string; listItem?: boolean }) {
  if (!useContext(McpEnabledContext)) return null;
  const link = <Link className={className} href={`/membros/integracoes/mcp${provider === "claude" ? "?provedor=claude#claude" : ""}`} prefetch={false}>
    {label ?? `Incluir no meu ${provider === "claude" ? "Claude" : "ChatGPT"}`}</Link>;
  return listItem ? <li>{link}</li> : link;
}

const endpoint = "https://www.apogee.community/mcp";
const prompts = {
  Codex: `Conecte minha conta Apogee ao Codex pelo MCP remoto ${endpoint}. Verifique com codex mcp list se ele já está configurado. Se estiver ausente, execute codex mcp add apogee --url ${endpoint}. Para autorizar a conexão, use codex mcp login apogee e aguarde meu login no navegador. Confirme quando conseguir listar as ferramentas da Apogee. Se esta conversa não tiver acesso ao terminal, me guie pela configuração do conector HTTP com OAuth usando esse endereço.`,
  Claude: `Conecte minha conta Apogee ao Claude pelo MCP remoto ${endpoint}. No Claude Code, consulte claude mcp list. Se o servidor estiver ausente, execute claude mcp add --transport http apogee ${endpoint}. Oriente-me a autorizar a conexão em /mcp. No Claude para web ou desktop, guie-me para adicionar esse endereço como conector personalizado e concluir o login no navegador. Confirme quando as ferramentas da Apogee estiverem disponíveis.`,
} as const;
type Client = keyof typeof prompts;
const clients: Client[] = ["Codex", "Claude"];

export function McpConnectionStrip({ className }: { className: string }) {
  const enabled = useContext(McpEnabledContext);
  const [feedback, setFeedback] = useState<{ client: Client; copied: boolean } | null>(null);
  if (!enabled) return null;

  async function copyPrompt(client: Client) {
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(prompts[client]);
      setFeedback({ client, copied: true });
    } catch {
      setFeedback({ client, copied: false });
    }
  }

  return (
    <section id="integracoes-ia" className={className} aria-labelledby="integracoes-ia-titulo">
      <span id="integracoes-ia-titulo">Use ferramentas da Apogee em Sua IA</span>
      <div>
        {clients.map(client => (
          <button data-ap-button="secondary" type="button" key={client} onClick={() => copyPrompt(client)}
            title={`Copiar o prompt para usar no ${client}`}>
            <Image src={`/design-system/icons/${client === "Codex" ? "chatgpt" : "claude"}.webp`}
              width={22} height={22} alt="" />
            {`Usar no ${client}`}
          </button>
        ))}
      </div>
      <span id="integracoes-ia-retorno" role="status">
        {feedback && (feedback.copied
          ? `Prompt copiado. Cole no ${feedback.client}.`
          : `Copie o prompt e cole no ${feedback.client}.`)}
      </span>
      {feedback && !feedback.copied && (
        <textarea aria-labelledby="integracoes-ia-retorno" readOnly value={prompts[feedback.client]}
          onFocus={event => event.currentTarget.select()} />
      )}
    </section>
  );
}

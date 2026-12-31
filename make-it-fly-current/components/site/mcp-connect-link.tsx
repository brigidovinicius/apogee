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
      <div>
        <h2 id="integracoes-ia-titulo">A Apogee <span>na <em>sua</em> IA.</span></h2>
        <p>Encontre oportunidades no Radar e confira os prazos sem sair da conversa.</p>
      </div>
      <div>
        <div data-ap-actions="">
          {clients.map(client => (
            <button data-ap-button="primary" type="button" key={client} onClick={() => copyPrompt(client)}>
              <Image src={`/design-system/icons/${client === "Codex" ? "chatgpt" : "claude"}.webp`}
                width={22} height={22} alt="" />
              {`Copiar para o ${client}`}
            </button>
          ))}
        </div>
        <p id="integracoes-ia-retorno" role="status" aria-atomic="true">
          {!feedback ? "Copie o prompt e cole na conversa para conectar sua conta."
            : feedback.copied ? `Prompt copiado. Cole na conversa com o ${feedback.client}.`
            : `Copie o texto abaixo e cole na conversa com o ${feedback.client}.`}
        </p>
        {feedback && !feedback.copied && (
          <textarea aria-labelledby="integracoes-ia-retorno" readOnly rows={4} value={prompts[feedback.client]}
            onFocus={event => event.currentTarget.select()} />
        )}
      </div>
    </section>
  );
}

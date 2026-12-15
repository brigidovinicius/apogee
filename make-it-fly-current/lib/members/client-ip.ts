import "server-only";
import { isIP } from "node:net";

export function memberIpHeaders(): string[] {
  return process.env.APPLICATION_HOSTING_PROVIDER === "caddy" ? ["x-apogee-client-ip"] : [];
}

// O cabeçalho só é confiável quando a borda o sobrescreve e o backend é privado.
// Não aceitar cadeias, portas, zone IDs ou fallback para outro provedor.
export function memberClientIp(headers: Headers): string | null {
  const header = memberIpHeaders()[0];
  const value = header ? headers.get(header) : null;
  if (value && !value.includes("%") && isIP(value)) return value;
  return process.env.NODE_ENV === "production" ? null : "127.0.0.1";
}

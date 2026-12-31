import "server-only";
import { randomUUID } from "node:crypto";

export function applicationOrigin(): string {
  const url = new URL(process.env.BETTER_AUTH_URL ?? "");
  const localHttp = url.protocol === "http:" && (
    (process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(url.hostname)) ||
    (process.env.APOGEE_LOCAL_PREVIEW === "1" && url.origin === "http://127.0.0.1:4381")
  );
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
      (url.protocol !== "https:" && !localHttp)) {
    throw new Error("Origem confiável da aplicação inválida.");
  }
  return url.origin;
}

export function memberMailAvailable(): boolean {
  return process.env.MEMBERS_EMAIL_ENABLED === "true" &&
    process.env.MEMBERS_RESEND_DOMAIN_VERIFIED === "true" &&
    /^re_[A-Za-z0-9_-]{10,}$/.test(process.env.MEMBERS_RESEND_API_KEY ?? "") &&
    process.env.MEMBERS_RESEND_FROM === "contato@apogee.community";
}

// This opt-in restricts the entire local test process, including auth messages.
function sandboxMail(message: { to: string; subject: string; text: string }) {
  const recipient = process.env.MEMBERS_SANDBOX_RECIPIENT;
  if (recipient === undefined) return message;
  if (process.env.STRIPE_MODE !== "test" || process.env.APOGEE_LOCAL_PREVIEW !== "1" ||
      applicationOrigin() !== "http://127.0.0.1:4381" || !recipient || recipient !== message.to) {
    throw new Error("Envio fora do ambiente ou destinatário de teste.");
  }
  return {
    subject: `[TESTE · sem cobrança real] ${message.subject}`,
    text: `Teste da Apogee sem cobrança real. Estes links funcionam somente no ambiente local de validação.\n\n${message.text}`,
  };
}

// O e-mail não carrega apogee.css. Use aqui as cores e o raio do botão primário.
function annualVerificationHtml(target: URL) {
  if (target.origin !== applicationOrigin() || target.username || target.password ||
      target.pathname !== "/api/auth/verify-email" || !target.searchParams.get("token")) {
    throw new Error("Link de confirmação inválido.");
  }
  const href = target.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const notice = process.env.MEMBERS_SANDBOX_RECIPIENT === undefined ? "" :
    '<p style="margin:16px 0 0">Teste da Apogee sem cobrança real. Este botão funciona apenas na prévia local.</p>';
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Confirme seu e-mail na Apogee</title>
</head>
<body style="margin:0;padding:0;background-color:#f8f3e7">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f8f3e7">
    <tr><td align="center" style="padding:32px 20px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:480px;text-align:left;font-family:Arial,sans-serif;color:#0e2747">
        <tr><td style="padding-bottom:18px;border-bottom:1px solid #ded5c3;font:28px/34px Georgia,serif;color:#1a3574">Apogee</td></tr>
        <tr><td style="padding:26px 0 22px">
          <h1 style="margin:0 0 12px;font:32px/38px Georgia,serif;color:#0e2747">Ative sua assinatura anual</h1>
          <p style="margin:0;font-size:16px;line-height:24px">Confirme seu e-mail em até uma hora para liberar o acesso à comunidade.</p>
        </td></tr>
        <tr><td>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
            <tr><td bgcolor="#303cee" align="center" style="border-radius:999px;mso-padding-alt:15px 20px">
              <a href="${href}" style="display:inline-block;padding:15px 20px;border-radius:999px;background-color:#303cee;color:#ffffff;font:600 16px/24px Arial,sans-serif;text-decoration:none">Confirmar meu e-mail</a>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding-top:24px;color:#465a70;font-size:14px;line-height:21px">
          <p style="margin:0">Se precisar entrar, use a mesma conta da compra. Se você não solicitou esta confirmação, ignore a mensagem.</p>${notice}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// provider_accepted significa submissão confirmada, nunca entrega à caixa.
export async function sendMemberMail(message: {
  to: string; subject: string; text: string; key?: string; unsubscribe?: string; annualVerificationUrl?: URL;
}): Promise<void> {
  if (!memberMailAvailable()) throw new Error("Envio de e-mail indisponível.");
  const { subject, text } = sandboxMail(message);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", redirect: "error", cache: "no-store",
    headers: { Authorization: `Bearer ${process.env.MEMBERS_RESEND_API_KEY}`, "Content-Type": "application/json",
      "Idempotency-Key": `members-${message.key ?? randomUUID()}` },
    body: JSON.stringify({
      from: `Apogee <${process.env.MEMBERS_RESEND_FROM}>`, to: [message.to], subject, text,
      ...(message.annualVerificationUrl && { html: annualVerificationHtml(message.annualVerificationUrl) }),
      ...(message.unsubscribe && { headers: {
        "List-Unsubscribe": `<${message.unsubscribe}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      } }),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Envio não confirmado pelo provedor.");
  const body: unknown = await response.json();
  if (!body || typeof body !== "object" || !("id" in body) || typeof body.id !== "string" || !body.id) {
    throw new Error("Envio não confirmado pelo provedor.");
  }
}

export async function sendMemberMailBatch(messages: { to: string; subject: string; text: string }[], key: string): Promise<void> {
  if (process.env.MEMBERS_SANDBOX_RECIPIENT !== undefined || !memberMailAvailable() || messages.length < 1 || messages.length > 100) throw new Error("Envio de e-mail indisponível.");
  const response = await fetch("https://api.resend.com/emails/batch", {
    method: "POST", redirect: "error", cache: "no-store",
    headers: { Authorization: `Bearer ${process.env.MEMBERS_RESEND_API_KEY}`, "Content-Type": "application/json",
      "Idempotency-Key": `members-${key}` },
    body: JSON.stringify(messages.map(({ to, subject, text }) => ({
      from: `Apogee <${process.env.MEMBERS_RESEND_FROM}>`, to: [to], subject, text,
    }))),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Envio do lote não confirmado pelo provedor.");
  const body = await response.json();
  if (!Array.isArray(body?.data) || body.data.length !== messages.length ||
      !body.data.every((item: { id?: unknown }) => typeof item?.id === "string" && item.id)) {
    throw new Error("Envio do lote não confirmado pelo provedor.");
  }
}

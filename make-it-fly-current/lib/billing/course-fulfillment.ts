import "server-only";
import { createHmac } from "node:crypto";
import { createEmailVerificationToken } from "better-auth/api";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { syncGrokPurchase } from "./grok-attribution";
import type Stripe from "stripe";
import { AI_TEAM_PRICE_CENTS as amount } from "@/content/products";
import { getAuth } from "@/lib/members/auth";
import { applicationOrigin, sendMemberMail } from "@/lib/members/mail";
import { emailSchema } from "@/lib/members/validation";
import { COURSE_PATH, courseConfig, notifyCourseBuyer, recordCoursePayment, type BuyerAccount, type CourseConfig } from "./course-store";

function id(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id;
}

async function readPayment(stripe: Stripe, sessionId: string, config: CourseConfig) {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.id !== sessionId || session.mode !== "payment" || session.status !== "complete" ||
      session.payment_status !== "paid" || session.livemode !== config.livemode ||
      id(session.payment_link) !== config.link || session.currency !== "brl" ||
      session.amount_subtotal !== amount || session.amount_total !== amount ||
      session.automatic_tax?.enabled !== false || session.total_details?.amount_tax ||
      session.total_details?.amount_shipping || session.total_details?.amount_discount) return null;

  const items = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 2 });
  const item = items.data[0];
  if (items.has_more || items.data.length !== 1 || item.quantity !== 1 ||
      item.amount_subtotal !== amount || item.amount_total !== amount ||
      item.price?.id !== config.price || id(item.price.product) !== config.product ||
      item.price.type !== "one_time" || item.price.unit_amount !== amount ||
      item.price.livemode !== config.livemode || item.price.currency !== "brl") return null;

  const intentId = id(session.payment_intent);
  if (!intentId) return null;
  const intent = await stripe.paymentIntents.retrieve(intentId, { expand: ["latest_charge"] });
  const charge = intent.latest_charge;
  if (intent.id !== intentId || intent.status !== "succeeded" || intent.amount_received !== amount ||
      intent.livemode !== config.livemode || intent.currency !== "brl" || intent.amount !== amount ||
      !charge || typeof charge === "string" || !charge.paid || !charge.captured ||
      id(charge.payment_intent) !== intentId || charge.amount !== amount ||
      charge.amount_captured !== amount || charge.livemode !== config.livemode || charge.currency !== "brl") return null;

  const email = emailSchema.parse(session.customer_details?.email);
  let status: "paid" | "refunded" | "disputed" = "paid";
  if (charge.refunded || charge.amount_refunded >= amount) {
    status = "refunded";
  } else if (charge.disputed) {
    const disputes = await stripe.disputes.list({ payment_intent: intentId, limit: 100 });
    if (disputes.has_more || !disputes.data.length || disputes.data.some(d => d.status !== "won")) status = "disputed";
  }
  return { intent: intentId, email, status, reference:session.client_reference_id };
}

async function receiptKey(session: string, email: string) {
  const { secret } = await getAuth().$context;
  return createHmac("sha256", secret).update(JSON.stringify(["course-receipt-v1", session, email])).digest("hex");
}

async function prepareAccess(to: string, session: string, account: BuyerAccount) {
  const origin = applicationOrigin();
  const path = new URL(COURSE_PATH, origin);
  const steps: string[] = [];
  if (account === "new") {
    const signup = new URL("/membros/cadastro", origin);
    signup.searchParams.set("next", COURSE_PATH);
    steps.push(`Crie sua conta com o mesmo e-mail usado na compra. Em seguida, abra o link de confirmação que enviaremos.\n${signup.href}`);
  } else if (account === "verify") {
    // Use the same token, lifetime and endpoint as the member verification flow.
    // Neither the token nor the purchase reference is stored in the course URL.
    const auth = await getAuth().$context;
    const verification = new URL("/api/auth/verify-email", origin);
    verification.searchParams.set("token", await createEmailVerificationToken(
      auth.secret, to, undefined, auth.options.emailVerification?.expiresIn,
    ));
    verification.searchParams.set("callbackURL", path.href);
    steps.push(`Confirme o e-mail da sua conta para acessar o curso. O link vale por uma hora.\n${verification.href}`,
      "Se você não reconhece essa conta, não confirme o e-mail. Entre em contato com o suporte da Apogee.");
  }
  if (account === "blocked") {
    steps.push("Não foi possível liberar o curso nesta conta. Fale com o suporte da Apogee antes de tentar novamente.");
  } else {
    steps.push(`Acesse o curso com o e-mail da compra.\n${path.href}`);
    if (account !== "verified") steps.push("Se o link de confirmação expirar, solicite outro na página do curso.");
  }
  const price = (amount / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");
  const message = {
    subject: "Compra confirmada · Sua equipe de funcionários IA",
    text: [
      `Recebemos seu pagamento único de ${price} pelo curso Sua equipe de funcionários IA, da Apogee.`,
      ...steps,
      ...(account === "blocked" ? [] : ["Na página do curso, selecione “Começar curso” para abrir o primeiro módulo do Capítulo 2. Para voltar, use “Meu curso” na página inicial da comunidade. Sua compra mantém os recursos gratuitos da Apogee e não gera assinatura."]),
      "Para pedir ajuda, escreva para contato@apogee.community.",
    ].join("\n\n"),
  };
  return symmetricEncrypt({ key: await receiptKey(session, to), data: JSON.stringify(message) });
}

async function sendAccess(to: string, session: string, encrypted: string) {
  const data = await symmetricDecrypt({ key: await receiptKey(session, to), data: encrypted });
  const { subject, text } = JSON.parse(data);
  await sendMemberMail({ to, key: `course-${session}`, subject, text });
}

export async function fulfillCourseEvent(stripe: Stripe, event: Stripe.Event) {
  const config = courseConfig();
  if (!config || event.account || event.livemode !== config.livemode) return;
  let sessionId: string;
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    if (id(session.payment_link) !== config.link) return;
    sessionId = session.id;
  } else if (event.type === "charge.refunded" || event.type === "charge.dispute.created" ||
      event.type === "charge.dispute.closed") {
    const intent = id(event.data.object.payment_intent);
    if (!intent) return;
    const result = await stripe.checkout.sessions.list({ payment_intent: intent, limit: 2 });
    if (result.has_more || result.data.length !== 1 || id(result.data[0].payment_link) !== config.link) return;
    sessionId = result.data[0].id;
  } else return;
  let reference: string | null = null;
  const notify = await recordCoursePayment(sessionId, config, async () => {
    const payment = await readPayment(stripe, sessionId, config);
    if (payment?.status === "paid") reference = payment.reference;
    return payment;
  });
  // Access has already committed. A failed receipt must not suppress the
  // conversion, or vice versa. Await both before acknowledging the webhook.
  const outcomes = await Promise.allSettled([
    notify ? notifyCourseBuyer(
      sessionId,
      (email, account) => prepareAccess(email, sessionId, account),
      (email, encrypted) => sendAccess(email, sessionId, encrypted),
    ) : undefined,
    syncGrokPurchase(stripe, sessionId, reference, config.livemode),
  ]);
  for (const outcome of outcomes) {
    if (outcome.status === "rejected") throw outcome.reason;
  }
}

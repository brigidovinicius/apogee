import "server-only";
import { APIError, betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { after } from "next/server";
import { username } from "better-auth/plugins";
import { applicationOrigin, sendMemberMail } from "./mail";
import { getDb } from "./db";
import { googleUsernameFromSubject } from "./google-oauth";
import * as schema from "./schema";
import { nameSchema, usernameSchema } from "./validation";
import { enforceMemberAuthAbuse } from "./auth-abuse";
import { memberIpHeaders } from "./client-ip";
import { billingConfig, RADAR_ACCESS_PATH, radarBillingEnabled } from "@/lib/billing/config";
import { radarPurchaseNeedsVerification } from "@/lib/billing/store";
import { COURSE_PATH, courseNeedsVerification } from "@/lib/billing/course-store";
import { PASSWORD_RESET_EXPIRES_IN } from "./password-recovery";
import { oauthProvider } from "@better-auth/oauth-provider";
import { mcpEnabled } from "@/lib/mcp/config";
import { mcpOAuthOptions } from "@/lib/mcp/oauth-config";
import * as mcpSchema from "@/lib/mcp/schema";
import { captureMcpConsentSnapshot, registerMcpAuthorizationCode } from "@/lib/mcp/families";

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET ausente ou curto demais (mínimo 32 caracteres).");
  }

  return betterAuth({
    appName: "Apogee Membros",
    logger: { log: () => { console.error("[membros] ocorrência do provedor de autenticação"); } },
    onAPIError: { onError: (error) => {
      if (error instanceof APIError && error.status !== "INTERNAL_SERVER_ERROR") throw error;
      throw new APIError("INTERNAL_SERVER_ERROR", { message: "Não foi possível concluir a autenticação." });
    } },
    secret,
    baseURL: applicationOrigin(),
    trustedOrigins: [applicationOrigin()],
    database: drizzleAdapter(getDb(), { provider: "pg", schema: { ...schema, ...mcpSchema }, transaction: true }),
    verification: { storeIdentifier: { default: "plain", overrides: { "reset-password:": "hashed" } } },
    emailAndPassword: {
      enabled: true,
      // O acesso público existente é preservado. Convites exigem verificação no servidor.
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      resetPasswordTokenExpiresIn: PASSWORD_RESET_EXPIRES_IN,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        const target = new URL(url);
        if (target.origin !== applicationOrigin()) throw new Error("Origem inválida.");
        // A latência/falha do provedor não pode revelar se a conta existe.
        after(async () => {
          try {
            await sendMemberMail({ to: user.email, subject: "Redefina sua senha na Apogee",
              text: `Recebemos uma solicitação para redefinir sua senha na Apogee.\n\nAbra este link para escolher uma nova senha: ${target.href}\n\nO link vale por 30 minutos e pode ser usado uma única vez. Se você não solicitou esta alteração, ignore este e-mail. Sua senha continua a mesma.` });
            console.info("[membros] recuperação de senha: envio aceito pelo provedor");
          } catch {
            console.error("[membros] envio de recuperação de senha indisponível");
          }
        });
      },
    },
    emailVerification: {
      sendOnSignUp: false,
      autoSignInAfterVerification: false,
      expiresIn: 3600,
      sendVerificationEmail: async ({ user, url }) => {
        const target = new URL(url);
        if (target.origin !== applicationOrigin()) throw new Error("Origem inválida.");
        const callback = target.searchParams.get("callbackURL");
        if (callback && ["/membros/assinatura", "/membros/ativar-assinatura"].includes(new URL(callback, target.origin).pathname)) {
          return sendMemberMail({
            to: user.email,
            subject: "Confirme seu e-mail para ativar a assinatura anual da Apogee",
            annualVerificationUrl: target,
            text: `Para ativar sua assinatura anual, abra o link de confirmação em até uma hora.\n\n${target.href}\n\nSe precisar entrar, use a mesma conta da compra. Se você não solicitou este link, ignore a mensagem.`,
          });
        }
        if (callback === COURSE_PATH || callback === `${target.origin}${COURSE_PATH}`) {
          return sendMemberMail({
            to: user.email,
            subject: "Confirme seu e-mail para acessar o curso da Apogee",
            text: `Abra o link abaixo para confirmar seu e-mail e acessar a página do curso “Sua equipe de funcionários IA”.\n\n${target.href}\n\nO link vale por uma hora. Se precisar entrar na Apogee, use o mesmo e-mail da compra. Se não solicitou a confirmação, ignore esta mensagem.`,
          });
        }
        await sendMemberMail({ to: user.email, subject: "Confirme seu e-mail na Apogee",
          text: `Confirme o controle do seu e-mail: ${target.href}\n\nSe você já comprou o Radar com este e-mail, confirme para liberar automaticamente seu acesso vitalício. Depois, volte à Apogee para continuar. A verificação não concede papel administrativo.` });
      },
    },
    hooks: {
      before: createAuthMiddleware(async context => {
        await enforceMemberAuthAbuse(context);
        await captureMcpConsentSnapshot(context);
      }),
      after: createAuthMiddleware(async (ctx): Promise<void> => {
        // Cobre o formulário (Server Action) e a API. Só o cadastro concluído
        // de quem tem compra paga pendente recebe este envio automático.
        if (ctx.path !== "/sign-up/email") return;
        const user = ctx.context.newSession?.user;
        if (!user || user.emailVerified) return;
        try {
          const fromCourse = ctx.body?.callbackURL === COURSE_PATH;
          const course = await courseNeedsVerification(user.id);
          const radar = !(fromCourse && course) && radarBillingEnabled() &&
            await radarPurchaseNeedsVerification(user.id, billingConfig().livemode);
          if (!course && !radar) return;
          await getAuth().api.sendVerificationEmail({ body: {
            email: user.email, callbackURL: `${applicationOrigin()}${radar ? RADAR_ACCESS_PATH : COURSE_PATH}`,
          } });
        } catch {
          // A conta já existe: não informar falha no cadastro nem expor dados.
          // O comprador pode entrar e solicitar o reenvio na página de acesso.
          console.error("[membros] confirmação automática indisponível. Reenvio disponível.");
        }
      }),
    },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        // O Google informa a verificação do e-mail no ID token. Exigimos esse
        // sinal antes de criar sessão ou permitir a entrada com este provider.
        requireEmailVerification: true,
        // A tela de entrada não deve criar uma conta por acidente. A tela de
        // cadastro envia requestSignUp explicitamente.
        disableImplicitSignUp: true,
        mapProfileToUser: (profile) => ({
          username: googleUsernameFromSubject(profile.sub),
          // Nunca persiste nome inválido do provedor; confirmação é obrigatória.
          name: nameSchema.safeParse(profile.name).success ? nameSchema.parse(profile.name) : "Membro",
          nameNeedsConfirmation: true,
        }),
      },
    },
    account: {
      accountLinking: {
        // Impede vincular uma credencial social a um cadastro local cujo e-mail
        // ainda não foi confirmado. A confirmação agora está disponível no convite.
        requireLocalEmailVerified: true,
        // O vínculo automático continua limitado ao e-mail idêntico e não
        // altera nenhum dado da conta local já existente.
        allowDifferentEmails: false,
        updateUserInfoOnLink: false,
      },
    },
    user: {
      additionalFields: {
        canManageAdmins: { type: "boolean", required: false, defaultValue: false, input: false },
        blocked: { type: "boolean", required: false, defaultValue: false, input: false },
        nameNeedsConfirmation: { type: "boolean", required: false, defaultValue: false, input: false },
        bio: { type: "string", required: false, input: false },
        role: { type: "string", required: false, defaultValue: "member", input: false },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      enabled: process.env.NODE_ENV === "production",
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-in/username": { window: 60, max: 5 },
        "/sign-up/email": { window: 3600, max: 5 },
        "/send-verification-email": { window: 3600, max: 5 },
        "/verify-email": { window: 60, max: 10 },
        "/request-password-reset": { window: 3600, max: 5 },
        "/reset-password": { window: 600, max: 10 },
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: memberIpHeaders() },
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    databaseHooks: {
      verification: {
        create: { before: async value => { await registerMcpAuthorizationCode(value); } },
      },
      user: {
        create: {
          // Vale também para chamadas diretas a /api/auth/sign-up/email.
          before: async (user) => {
            const name = nameSchema.safeParse(user.name);
            const handle = usernameSchema.safeParse((user as { username?: unknown }).username);
            if (!name.success || !handle.success) {
              throw new APIError("BAD_REQUEST", { message: "Nome ou usuário inválido." });
            }
            return { data: { ...user, name: name.data, username: handle.data, role: "member", canManageAdmins: false, blocked: false } };
          },
        },
        update: {
          before: async (data) => {
            if (data.name === undefined) return;
            const parsed = nameSchema.safeParse(data.name);
            if (!parsed.success) throw new APIError("BAD_REQUEST", { message: "Informe seu nome, sem links ou e-mails." });
            return { data: { ...data, name: parsed.data } };
          },
        },
      },
      session: {
        create: {
          before: async (data, context) => {
            // Usa o adapter do contexto para enxergar o usuário recém-criado
            // na mesma transação do cadastro, ainda não visível em getDb().
            const account = await context?.context.internalAdapter.findUserById(data.userId);
            if (!account || (account as { blocked?: boolean }).blocked) throw new APIError("FORBIDDEN", { message: "Conta indisponível." });
          },
        },
      },
    },
    plugins: [
      ...(mcpEnabled() ? [oauthProvider(mcpOAuthOptions())] : []),
      username({
        displayUsername: false,
        minUsernameLength: 3,
        maxUsernameLength: 30,
        usernameValidator: (value) => usernameSchema.safeParse(value).success,
      }),
      nextCookies(), // precisa ser o último plugin
    ],
  });
}

export type MembersAuth = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as typeof globalThis & { __apogeeMembersAuth?: MembersAuth };

export function getAuth(): MembersAuth {
  globalForAuth.__apogeeMembersAuth ??= createAuth();
  return globalForAuth.__apogeeMembersAuth;
}

// Executado pelo web antes de abrir a porta. Nunca imprima o valor rejeitado.
const secret = process.env.BETTER_AUTH_SECRET ?? "";
const publicCopy = Object.entries(process.env).some(([key, value]) =>
  (key.startsWith("NEXT_PUBLIC_") || key === "APPLICATION_ORIGIN" || key === "BETTER_AUTH_URL") &&
  value?.trim() === secret
);

if (
  secret.length < 32 ||
  secret !== secret.trim() ||
  /[\r\n]/.test(secret) ||
  /[a-z][a-z0-9+.\-]*:\/\//i.test(secret) ||
  /^(?:export\s+)?[A-Z_][A-Z0-9_]*\s*=\s*[^=\s]/i.test(secret) ||
  /^(.)\1+$/u.test(secret) ||
  publicCopy
) {
  console.error("BETTER_AUTH_SECRET inválido. Confira a configuração privada antes de iniciar o site.");
  process.exit(1);
}

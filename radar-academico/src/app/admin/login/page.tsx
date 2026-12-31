import { ActionArrow } from "../_components/action-arrow";
import Link from "next/link";
import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="radar-rail radar-login flex min-h-screen items-center">
      <form action={login} className="w-full rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">Área restrita</p>
        <h1 id="experiencia" tabIndex={-1} className="mt-2 text-3xl font-semibold text-slate-950">Administração do Radar</h1>
        <p className="mt-2 text-sm">Acesso da equipe de fontes. <Link href="/" prefetch={false} className="underline">Ver oportunidades públicas</Link></p>
        <label className="mt-8 block text-sm font-medium text-slate-700" htmlFor="password">Senha</label>
        <input id="password" name="password" type="password" required className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-3" />
        {erro ? <p role="alert" className="mt-3 text-sm text-red-700">Senha inválida.</p> : null}
        <button type="submit" data-ap-button="primary" className="mt-6 w-full">Entrar <ActionArrow /></button>
      </form>
    </main>
  );
}
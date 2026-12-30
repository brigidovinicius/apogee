"use client";
import { actionLabels } from "@/lib/action-labels";
export default function ErrorPage({ reset }: { reset: () => void }) { return <section data-pilot-signal="failed"><h2>Não foi possível carregar a Caixa de Ferramentas.</h2><p>Seu acesso não foi alterado. Tente novamente em instantes.</p><button type="button" data-ap-button="primary" onClick={reset}>{actionLabels.retry}</button></section>; }

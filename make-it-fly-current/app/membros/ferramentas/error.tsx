"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <section><h2>Não foi possível carregar a Caixa de Ferramentas.</h2><p>Seu acesso não foi alterado. Tente novamente em instantes.</p><button data-ap-button="primary" onClick={reset}>Tentar novamente</button></section>; }

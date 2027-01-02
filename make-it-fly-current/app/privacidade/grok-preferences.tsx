"use client";

import { useState, useSyncExternalStore } from "react";
import { browserRefusesBehavior } from "@/components/analytics/behavior-client";
import { permissionExpiry, setGrokPermission, watchGrokPermission } from "@/components/products/grok-permission";
import styles from "./privacy.module.css";

function snapshot() {
  return browserRefusesBehavior() ? "blocked" : permissionExpiry() ? "allowed" : "off";
}

export function GrokPreferences() {
  const status = useSyncExternalStore(watchGrokPermission, snapshot, () => "loading");
  const [failed, setFailed] = useState(false);
  return (
    <section id="medicao-curso" aria-labelledby="medicao-curso-titulo" data-measurement-choice="">
      <h2 id="medicao-curso-titulo">Anúncios do treinamento Grok Bot</h2>
      <p>Na primeira visita à página do curso, você pode aceitar, recusar ou ajustar a medição. A escolha sobre anúncios vale por até 30 dias neste navegador e pode ser alterada aqui.</p>
      <p>Você pode comprar com a medição desligada. Nesse caso, a Stripe e a Apogee podem registrar no pagamento um código fixo da oferta (E14 ou R01), igual para todas as pessoas que usam aquele link. Isso permite comparar vendas por link sem enviar a compra à Meta nem guardar um identificador de clique.</p>
      <label className={styles.measurement}>
        <input type="checkbox" name="grok-ads" autoComplete="off" checked={status === "allowed"}
          disabled={status === "blocked" || status === "loading"}
          onChange={event => setFailed(!setGrokPermission(event.currentTarget.checked))} />
        <span>Permitir que a Apogee vincule minha compra ao anúncio na Stripe e compartilhe a medição com a Meta.</span>
      </label>
      <p role="status">{failed ? "Não foi possível salvar a escolha. A medição de anúncios está desligada nesta página." :
        status === "blocked" ? "Seu navegador solicitou que a medição permaneça desligada." :
        status === "allowed" ? "Medição de anúncios permitida." : status === "off" ? "Medição de anúncios desligada." : ""}</p>
      <p>A medição de uso do site tem uma escolha separada. Quando permitida, somamos as interações com a demonstração, os módulos, as dúvidas e a oferta. Para comparar duas versões de anúncio, essas contagens usam apenas um rótulo fixo, sem vincular a visita à sua conta ou compra.</p>
      <details>
        <summary data-ap-disclosure="">Quais dados são usados?</summary>
        <p>Com a permissão, o Pixel da Meta pode usar cookies para medir a visita à oferta, o produto visto e o início do pagamento. A Apogee pode registrar na Stripe a origem, os códigos do anúncio, conjunto e campanha, uma referência e o tipo de dispositivo.</p>
        <p>Quando há um código de clique válido, a confirmação da compra pode enviar à Meta esse código, dados do navegador, produto, horário, valor e uma referência aleatória. A integração de anúncios não envia nome, e-mail ou cartão. A Meta pode tratar dados fora do Brasil.</p>
        <p>Desmarcar interrompe novas medições na página. Um pagamento já iniciado com autorização pode ser confirmado depois. A limpeza de dados temporários ocorre na primeira gravação após sete dias e a da atribuição local após 90 dias. A origem permanece no registro financeiro da Stripe.</p>
      </details>
    </section>
  );
}

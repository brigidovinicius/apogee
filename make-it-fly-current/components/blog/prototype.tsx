"use client";
import { useState } from "react";
import styles from "@/app/blog/blog.module.css";

export function Prototype() {
  const [repository, setRepository] = useState(true);
  const [video, setVideo] = useState(true);
  const [disclosure, setDisclosure] = useState(false);
  const [corrected, setCorrected] = useState(false);
  const missing = [!repository && "repositório", !video && "vídeo", !disclosure && "declaração de IA"].filter(Boolean);
  const ready = corrected ? missing.length === 0 : repository && video;
  return <section className={styles.practice} aria-labelledby="testar-prototipo">
    <h2 id="testar-prototipo">A entrega está completa?</h2>
    <p>Use o simulador local. A organização fictícia exige os três itens. Nenhum arquivo é enviado.</p>
    <label><input type="checkbox" checked={repository} onChange={e => setRepository(e.target.checked)} />Repositório público</label>
    <label><input type="checkbox" checked={video} onChange={e => setVideo(e.target.checked)} />Vídeo da demonstração</label>
    <label><input type="checkbox" checked={disclosure} onChange={e => setDisclosure(e.target.checked)} />Declaração de uso de IA</label>
    <p role="status"><strong>{corrected ? "Versão corrigida" : "Versão com falha"}</strong> · {ready ? "Pronto para enviar." : "Entrega incompleta."} {missing.length ? "Falta conferir " + missing.join(", ") + "." : "Todos os itens estão presentes."}</p>
    <button data-ap-button="primary" type="button" onClick={() => setCorrected(!corrected)}>{corrected ? "Rever a falha" : "Aplicar correção"}</button>
  </section>;
}

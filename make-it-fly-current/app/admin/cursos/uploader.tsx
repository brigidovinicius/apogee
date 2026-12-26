"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { maxMaterials, type Lesson, type Library } from "@/lib/courses/catalog";
import { send, upload, validateFile } from "./upload";
import styles from "./upload.module.css";

export function Uploader({ initial }: { initial: Library }) {
  return <Editor key={initial.revision} initial={initial} />;
}

function Editor({initial}: {initial: Library}) {
  const router = useRouter();
  const [editing,setEditing] = useState<Lesson>();
  const [percent,setPercent] = useState<number>();
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const title = useRef<HTMLInputElement>(null);
  const busy = percent !== undefined;
  const last = initial.lessons.at(-1);
  const moduleNumber = editing?.module ?? last?.module ?? 1;
  const ready = initial.lessons.filter(l => l.ready).length;
  function select(item?: Lesson) {
    setEditing(item);
    setError("");
    requestAnimationFrame(() => title.current?.focus());
  }

  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    setError(""); setMessage(""); setPercent(0);
    try {
      await fn();
      setMessage("Alteração salva. Atualizando a lista…");
      router.refresh();
    } catch (e) {
      setPercent(undefined);
      setError(e instanceof Error && !(e instanceof TypeError) && !(e instanceof SyntaxError)
        ? e.message : "O envio foi interrompido. Confira sua conexão e a sessão antes de tentar novamente.");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const files = (key: string) => form.getAll(key).filter((f): f is File => f instanceof File && Boolean(f.name));
    void perform(async () => {
      const [movie] = files("movie"), [subtitle] = files("subtitle"), attachments = files("materials");
      const keep = form.getAll("keep").map(String);
      if (!movie && !editing) throw new Error("Selecione o vídeo da aula.");
      if (attachments.length + keep.length > maxMaterials) throw new Error("Escolha até oito materiais por aula.");
      if (movie) validateFile(movie,["mp4"]);
      if (subtitle) validateFile(subtitle,["vtt"]);
      for (const file of attachments) validateFile(file,["pdf","txt","csv"]);
      const total = [movie,subtitle,...attachments].reduce((n,f) => n+(f?.size ?? 0),0);
      let bytes = 0;
      const progress = (count: number) => {
        bytes += count;
        setPercent(Math.round(100*bytes/total));
      };
      const video = movie ? await upload(movie,progress) : editing?.video.id;
      const captions = subtitle ? await upload(subtitle,progress) :
        form.has("captions") ? editing?.captions?.id : undefined;
      for (const file of attachments) keep.push(await upload(file,progress));
      await send({op:"save",revision:initial.revision,id:editing?.id,title:form.get("title"),
        module:Number(form.get("module")),position:Number(form.get("position")),ready:form.has("ready"),track:form.has("track"),
        video,captions,materials:keep});
    });
  }

  return <div className={styles.layout}>
    <section className={styles.list} aria-label="Aulas salvas">
      <h2>Programa do curso</h2>
      <p>{ready} de {initial.lessons.length} aulas prontas</p>
      {!initial.lessons.length && <p>Envie a primeira aula para conferir o vídeo e os arquivos na prévia.</p>}
      {initial.lessons.map((item,i) => <div key={item.id}>
        {initial.lessons[i-1]?.module !== item.module && <h3>Módulo {item.module}</h3>}
        <div className={styles.row}>
          <div><strong>{item.position}. {item.title}</strong>
            <p>{item.ready ? (item.track ? "Pronta · Também na trilha" : "Pronta") : "Rascunho"} · {item.captions ? "Com legenda" : "Sem legenda"} · {item.materials.length} {item.materials.length === 1 ? "material" : "materiais"}</p>
          </div>
          <button type="button" disabled={busy} aria-busy={busy} onClick={() => select(item)} aria-label={"Editar "+item.title} data-ap-button="secondary">Editar</button>
        </div>
      </div>)}
    </section>
    <form className={styles.form} onSubmit={submit} key={editing?.id ?? "new"} data-ap-card="">
      <h2>{editing ? "Editar aula" : "Nova aula"}</h2>
      <fieldset disabled={busy}>
        <label>Título da aula<input ref={title} name="title" maxLength={150} required defaultValue={editing?.title} /></label>
        <div className={styles.numbers}>
          <label>Módulo<input type="number" name="module" min={1} max={99} required defaultValue={moduleNumber} /></label>
          <label>Nº da aula<input type="number" name="position" min={1} max={999} required defaultValue={editing?.position ?? (last?.position ?? 0)+1} /></label>
        </div>
        <label>{editing ? "Substituir vídeo" : "Vídeo"} · MP4 até 2 GB
          <input type="file" name="movie" accept=".mp4" required={!editing} /></label>
        {editing && <p>Vídeo atual · {editing.video.name}</p>}
        <label>Legenda opcional · WebVTT até 2 MB<input type="file" name="subtitle" accept=".vtt" /></label>
        {editing?.captions && <label className={styles.option}><input type="checkbox" name="captions" defaultChecked /> Manter {editing.captions.name} se não enviar outra</label>}
        <label>Materiais opcionais · até 8 arquivos PDF, TXT ou CSV de 32 MB cada
          <input type="file" name="materials" multiple accept=".pdf,.csv,.txt" /></label>
        {editing?.materials.map(f => <label key={f.id} className={styles.option}>
          <input type="checkbox" name="keep" value={f.id} defaultChecked /> Manter {f.name}</label>)}
        <label className={styles.option}><input type="checkbox" name="ready" defaultChecked={editing?.ready ?? true} /> Aula pronta para compradores</label>
        <p>Desmarque para salvar como rascunho. Só administradores veem o rascunho.</p>
        <label className={styles.option}><input type="checkbox" name="track" defaultChecked={editing?.track ?? false} /> Incluir também na Trilha de Implementação</label>
        <p>Quando a aula estiver pronta, os assinantes anuais poderão acessar o vídeo, as legendas e os arquivos no módulo correspondente (1 a 3).</p>
        <div className={styles.actions}>
          <button data-ap-button="primary" type="submit">{busy ? "Salvando…" : "Salvar aula"}</button>
          {editing && <button type="button" data-ap-button="secondary" onClick={() => select()}>Cancelar</button>}
        </div>
      </fieldset>
      {busy && <progress aria-label="Progresso do envio" value={percent} max={100} />}
      <div role="status">{message || (busy ? (percent === 100 ? "Conferindo arquivos…" : "Enviando · "+percent+"%") : "")}</div>
      {error && <div role="alert">{error}</div>}
    </form>
  </div>;
}

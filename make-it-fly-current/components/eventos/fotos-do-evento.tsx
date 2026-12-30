"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { OUT_OF_OFFICE, photoUrl, PHOTO_OPT_IN, SELFIE_CONSENT, WORKSHOP, searchMessage, type AlbumPhoto, type PhotoOptIn } from "@/lib/eventos/catalogo";
import { usePhotoSearch } from "./use-photo-search";
import styles from "./eventos.module.css";

const errors: Record<string, string> = {
  consent_required: "Confirme sua autorização para usar a selfie na busca.",
  no_face: "Não encontramos um rosto. Tente uma selfie de frente, com boa iluminação.",
  multiple_faces: "Encontramos mais de um rosto. Tire uma selfie em que apareça só você.",
  invalid_image: "Não foi possível ler a imagem. Tire outra selfie.",
  invalid_format: "A câmera não gerou uma imagem compatível. Tente novamente.",
  invalid_size: "A selfie ficou grande demais para enviar. Tire outra foto.",
  upload_timeout: "O envio demorou demais. Tente novamente.",
  not_enrolled: "A busca ainda não está disponível para esta conta neste álbum.",
  busy: "Outra busca está em andamento. Tente novamente em instantes.",
  search_timeout: "Não foi possível concluir a busca a tempo. Tente novamente em instantes.",
  rate_limit: "Você fez várias buscas em sequência. Aguarde um minuto para tentar de novo.",
  forbidden: "Sua conta perdeu o acesso ao álbum.",
};
const failure = "Não foi possível concluir a busca. Tente novamente em instantes.";
const PAGE_SIZE = 36;
const SELFIE_EDGE = 1600;

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop());
}

function cameraError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") return "Permita o acesso à câmera no navegador para tirar a selfie.";
    if (error.name === "NotFoundError") return "Nenhuma câmera foi encontrada neste dispositivo.";
    if (error.name === "NotReadableError") return "A câmera está indisponível. Feche outros apps que possam estar usando a câmera e tente de novo.";
  }
  return "Não foi possível abrir a câmera. Tente novamente.";
}

async function savedPhotos(eventSlug: string) {
  const response = await fetch(photoUrl(eventSlug), { cache: "no-store" });
  if (!response.ok) throw new Error();
  return (await response.json()).photos as AlbumPhoto[];
}

function photoGroups(photos: AlbumPhoto[], grouped: boolean, latest: boolean) {
  if (!grouped || !photos.some(photo => photo.match)) {
    return [{ label: "", items: photos, offset: 0 }];
  }
  const recent = photos.filter(photo => latest && photo.match === "latest");
  const previous = photos.filter(photo => photo.match === "previous" || (!latest && photo.match === "latest"));
  return [
    { label: "Encontradas na última busca", items: recent, offset: 0 },
    { label: "Encontradas em buscas anteriores", items: previous, offset: recent.length },
    { label: "Outras fotos salvas", items: photos.filter(photo => !photo.match), offset: recent.length + previous.length },
  ];
}

export function FotosDoEvento({ eventSlug, album, browse, expires, selfieEnabled, children }: {
  eventSlug: string;
  children?: ReactNode;
  album: AlbumPhoto[]; browse: boolean; expires: string | null; selfieEnabled: boolean;
}) {
  const showAlbum = browse && eventSlug === OUT_OF_OFFICE.slug;
  const initialMode = showAlbum ? "browse" : "start";
  const consentUrl = photoUrl(eventSlug, "/consentimento");
  const [optIn, setOptIn] = useState<PhotoOptIn | null>(null);
  const [loadingOptIn, setLoadingOptIn] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const [selfieValidated, setSelfieValidated] = useState(false);
  const [mode, setMode] = useState<"start" | "browse" | "results" | "saved">(initialMode);
  const [expanded, setExpanded] = useState(false);
  const [camera, setCamera] = useState<"off" | "opening" | "preview">("off");
  const [cameraReady, setCameraReady] = useState(false);
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState<"search" | "validate" | "consent" | null>(null);
  const busy = progress !== null;
  const searching = showAlbum && progress === "search";
  const fromNotification = useRef(false);
  const photoHeading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const receiptPanel = useRef<HTMLDivElement>(null);
  const waitingForReceipt = useRef(false);
  const [loadingSaved, setLoadingSaved] = useState(showAlbum);
  const [loadedTicket, setLoadedTicket] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const [results, setResults] = useState<AlbumPhoto[]>([]);
  const [saved, setSaved] = useState<AlbumPhoto[]>([]);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<AlbumPhoto | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream>(null);
  const cameraRequest = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const releaseCamera = useCallback(() => {
    cameraRequest.current++;
    stopStream(stream.current);
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  const closeCamera = useCallback(() => {
    releaseCamera();
    setCamera("off");
    setCameraReady(false);
  }, [releaseCamera]);

  const { job, setJob, pending: processing, offline, acknowledge, retry } =
    usePhotoSearch(showAlbum && selfieEnabled, busy, closeCamera);
  const completed = job.state === "ready" ? job.ticket : null;
  const photos = mode === "browse" ? album : mode === "saved" ? saved : results;
  const groups = photoGroups(photos, showAlbum && mode === "saved" && job.state !== "idle",
    job.state === "ready" && job.found > 0);
  const selectedSaved = !!selected && saved.some(photo => photo.id === selected.id);
  const pending = busy || loadingOptIn || loadingSaved;
  const canCapture = !processing && optIn && (optIn.granted ? optIn.indexed || eventSlug === WORKSHOP.slug : showAlbum);
  const unavailable = showAlbum && expanded && optIn?.granted && !optIn.indexed;
  const selfieAction = showAlbum ? "Abrir câmera" : optIn?.indexed ? "Buscar com meu rosto" : "Validar selfie";
  const captureAction = showAlbum || optIn?.indexed ? "Tirar selfie e buscar" : "Tirar selfie";
  const receipt = job.state === "idle" ? "" : job.ticket;
  const showError = error && (job.state !== "failed" || searchMessage(job) !== error);

  useEffect(() => {
    if (mode === "saved" && loadedTicket === completed && !loadingSaved && !error && !document.hidden) void acknowledge();
  }, [mode, loadedTicket, completed, loadingSaved, error, acknowledge]);

  useEffect(() => {
    if (!waitingForReceipt.current || searching) return;
    waitingForReceipt.current = false;
    receiptPanel.current?.focus({ preventScroll: true });
    receiptPanel.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [searching]);

  useEffect(() => {
    // Ao fechar a câmera no celular, o aviso pode ficar acima da área visível.
    if (showAlbum && (searching || error || mode === "results" || unavailable)) {
      feedback.current?.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [showAlbum, searching, error, mode, unavailable]);

  useEffect(() => {
    if (!showAlbum) return;
    let active = true;
    savedPhotos(eventSlug)
      .then(photos => {
        if (!active) return;
        setSaved(photos);
        setLoadedTicket(completed);
        if (!fromNotification.current && window.location.hash === "#minhas-fotos") {
          fromNotification.current = true;
          setMode("saved");
          document.getElementById("minhas-fotos")?.scrollIntoView({ block: "start" });
        }
      })
      .catch(() => { if (active) setError("Não foi possível abrir suas fotos salvas. Tente novamente."); })
      .finally(() => { if (active) setLoadingSaved(false); });
    return () => { active = false; };
  }, [eventSlug, showAlbum, completed]);

  useEffect(() => {
    if (!selfieEnabled) return;
    // O login pode chegar por navegação interna e manter a política sem câmera.
    const entry = performance.getEntriesByType("navigation")[0];
    if (showAlbum && entry && new URL(entry.name).pathname !== window.location.pathname) {
      window.location.reload();
      return;
    }
    // A permissão vale para o documento. Saia do álbum com uma nova navegação.
    const leave = (event: MouseEvent) => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self") ||
        link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
      event.preventDefault();
      window.location.assign(link.href);
    };
    document.addEventListener("click", leave, true);
    window.addEventListener("pagehide", closeCamera);
    return () => {
      document.removeEventListener("click", leave, true);
      window.removeEventListener("pagehide", closeCamera);
      releaseCamera();
    };
  }, [closeCamera, releaseCamera, selfieEnabled, showAlbum]);

  async function openCamera() {
    setError("");
    setSelfieValidated(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("A câmera está indisponível neste navegador. Abra o álbum em um navegador que permita tirar fotos.");
      return;
    }

    const request = ++cameraRequest.current;
    setCamera("opening");
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 960 } },
      });
      const preview = video.current;
      if (request !== cameraRequest.current || !preview) {
        stopStream(next);
        return;
      }
      stream.current = next;
      preview.srcObject = next;
      setCamera("preview");
      await preview.play();
      if (request === cameraRequest.current && preview.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        setCameraReady(true);
      }
    } catch (error) {
      if (request !== cameraRequest.current) return;
      closeCamera();
      setError(cameraError(error));
    }
  }

  async function toggleSearch() {
    if (expanded) {
      setExpanded(false);
      closeCamera();
      setConsent(false);
      setSelfieValidated(false);
      setError("");
      return;
    }
    setExpanded(true);
    setOptIn(null);
    setWithdrawn(false);
    setLoadingOptIn(true);
    setError("");
    try {
      const response = await fetch(consentUrl, { cache: "no-store" });
      const state = await response.json();
      if (response.ok) setOptIn(state);
      else setError("Não foi possível abrir a busca. Feche e tente novamente.");
    } catch {
      setError("Não foi possível abrir a busca. Feche e tente novamente.");
    } finally {
      setLoadingOptIn(false);
    }
  }

  function clear() {
    closeCamera();
    setConsent(false);
    setSelfieValidated(false);
    setResults([]);
    setMode(initialMode);
    setVisible(PAGE_SIZE);
    setError("");
    setExpanded(false);
  }

  function requestOptIn(grant: boolean) {
    return fetch(consentUrl, {
      method: grant ? "POST" : "DELETE",
      headers: grant ? { "X-Apogee-Consent": PHOTO_OPT_IN } : undefined,
      cache: "no-store",
    });
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!optIn || !canCapture || pending || camera === "opening") return;
    if (camera === "off") {
      await openCamera();
      return;
    }
    const preview = video.current;
    if (!cameraReady || !preview?.videoWidth || !preview.videoHeight) {
      closeCamera();
      setError("Não foi possível tirar a selfie. Abra a câmera e tente novamente.");
      return;
    }

    setProgress(showAlbum || optIn.indexed ? "search" : "validate");
    setUnconfirmed(null);
    setWithdrawn(false);
    setError("");
    setMode(initialMode);
    setResults([]);
    setSelfieValidated(false);
    let sent = false;
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, SELFIE_EDGE / Math.max(preview.videoWidth, preview.videoHeight));
      canvas.width = Math.round(preview.videoWidth * scale);
      canvas.height = Math.round(preview.videoHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error();
      context.drawImage(preview, 0, 0, canvas.width, canvas.height);
      closeCamera();

      const upload = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
      canvas.width = 0;
      if (!upload) throw new Error();

      let validateOnly = !optIn.indexed;
      if (showAlbum || validateOnly) {
        // Só o toque em “Tirar selfie e buscar” autoriza a primeira busca.
        // Se o aceite já existia, confira se continua válido sem renová-lo.
        const availability = showAlbum && !optIn.granted
          ? await requestOptIn(true)
          : await fetch(consentUrl, { cache: "no-store" });
        if (!availability.ok) {
          const issue = await availability.json();
          setError(errors[issue.error] ?? "Não foi possível verificar sua autorização. A selfie não foi enviada.");
          return;
        }
        const state: PhotoOptIn = await availability.json();
        setOptIn(state);
        if (!state.granted) {
          setError(errors.consent_required);
          return;
        }
        if (showAlbum && !state.indexed) return;
        validateOnly = !state.indexed;
      }

      sent = true;
      const response = await fetch(photoUrl(eventSlug, "", validateOnly ? "validar" : undefined), {
        method: "POST", headers: { "Content-Type": upload.type, "X-Apogee-Consent": SELFIE_CONSENT,
          ...(showAlbum ? { Prefer: "respond-async" } : {}) },
        body: upload, cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) {
        if (payload.error === "consent_required") setOptIn({ granted: false, indexed: false });
        if (payload.error === "not_enrolled") setOptIn({ granted: true, indexed: false });
        setError(errors[payload.error] ?? failure);
        return;
      }
      if (showAlbum && response.status === 202) {
        waitingForReceipt.current = true;
        setJob(payload.search);
        setMode("saved");
        setVisible(PAGE_SIZE);
        setExpanded(false);
        return;
      }
      if (validateOnly) {
        if (payload.validated !== true) throw new Error();
        setSelfieValidated(true);
        return;
      }
      const matches: AlbumPhoto[] = payload.photos;
      const found = new Set(matches.map(photo => photo.id));
      setSaved(current => [...matches, ...current.filter(photo => !found.has(photo.id))]);
      setResults(matches);
      setMode("results");
      setVisible(PAGE_SIZE);
      setExpanded(false);
    } catch {
      closeCamera();
      if (showAlbum && sent) setUnconfirmed(receipt);
      else setError(failure);
    } finally {
      setProgress(null);
    }
  }

  async function openGallery(view: "browse" | "saved") {
    if (pending) return;
    clear();
    if (view === "browse") setMode(view);
    setLoadingSaved(true);
    try {
      setSaved(await savedPhotos(eventSlug));
      setLoadedTicket(completed);
      setMode(view);
    } catch {
      setError("Não foi possível abrir suas fotos salvas. Tente novamente.");
    } finally {
      setLoadingSaved(false);
    }
  }

  async function changeOptIn(grant: boolean) {
    if (pending || (grant && !consent)) return;
    closeCamera();
    setProgress("consent");
    setError("");
    try {
      const response = await requestOptIn(grant);
      const next = await response.json();
      if (!response.ok || next.granted !== grant) {
        setError(errors[next.error] ?? "Não foi possível atualizar sua autorização. Tente novamente.");
        return;
      }
      clear();
      setOptIn(next);
      if (!grant) setJob({ state: "idle" });
      setWithdrawn(!grant);
      setExpanded(true);
    } catch {
      setError("Não foi possível atualizar sua autorização. Tente novamente.");
    } finally {
      setProgress(null);
    }
  }

  function openPhoto(photo: AlbumPhoto) {
    closeCamera();
    setSelected(photo);
    setSaveError("");
    dialog.current?.showModal();
  }

  async function changeSavedPhoto(photo: AlbumPhoto) {
    if (saving || loadingSaved) return;
    const remove = selectedSaved;
    setSaving(true);
    setSaveError("");
    try {
      const response = await fetch(photoUrl(eventSlug, `/${photo.id}/salvar`), {
        method: remove ? "DELETE" : "PUT", cache: "no-store",
      });
      if (!response.ok) throw new Error();
      setSaved(current => {
        const others = current.filter(item => item.id !== photo.id);
        return remove ? others : [photo, ...others];
      });
      if (remove && mode === "saved") dialog.current?.close();
    } catch {
      setSaveError(remove ? "Não foi possível remover a foto dos salvos." : "Não foi possível salvar a foto.");
    } finally {
      setSaving(false);
    }
  }

  function jumpToSaved() {
    if (pending) return;
    void openGallery("saved");
    photoHeading.current?.focus({ preventScroll: true });
    photoHeading.current?.scrollIntoView({ block: "start" });
  }

  return <>
  {showAlbum && children && <div className={styles.section}>
    {!searching && job.state !== "idle" && <p>{searchMessage(job)}</p>}
    {job.state === "processing" && job.total > 0 &&
      <progress className={styles.photoProgress} value={job.processed} max={job.total} aria-label="Fotos verificadas" />}
    <div className={styles.actions}>
      <button type="button" data-ap-button="primary" aria-controls="fotos-do-album"
        disabled={pending} aria-busy={pending} onClick={jumpToSaved}>
        Ver minhas fotos{saved.length > 0 && ` (${saved.length})`}
      </button>
      {offline && <button type="button" data-ap-button="secondary" onClick={retry}>Tentar atualizar a busca</button>}
    </div>
    {offline && <p>Sem atualização da busca. Confira sua conexão.</p>}
    {job.state === "ready" && !job.found && saved.length > 0 &&
      <p className={styles.meta}>As que você já salvou continuam disponíveis.</p>}
  </div>}
  {children}
  <section id="fotos-do-album" data-ap-card="" className={styles.panel} aria-labelledby="fotos-evento">
    <h2 id="fotos-evento" ref={photoHeading} tabIndex={-1} className={styles.photoAnchor} data-ap-title=""><span id={showAlbum ? "minhas-fotos" : undefined} className={styles.photoAnchor}>Fotos do evento</span></h2>
    {expires && <p>O álbum fica disponível até {expires}.</p>}
    {showAlbum && selfieEnabled && !searching && <div role="status" aria-live="polite" aria-atomic="true"
      ref={receiptPanel} tabIndex={-1} className={styles.receipt}>
      {job.state !== "idle" && <>
        <p>{searchMessage(job)}</p>
        {processing ? <p>Você pode sair desta página. Vamos avisar em Notificações quando a busca terminar.</p>
          : <p>Última busca em {new Date(job.updated * 1000).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.</p>}
      </>}
    </div>}
    {(offline || unconfirmed === receipt) && <div className={styles.actions}>
      <p role="alert">{offline ? "Não foi possível atualizar o andamento da busca." :
        "Não recebemos a confirmação do envio. Confira o andamento antes de tirar outra selfie."}</p>
      <button type="button" data-ap-button="secondary" onClick={retry}>Atualizar andamento</button>
    </div>}
    <div className={styles.actions}>
      {selfieEnabled && <button type="button" data-ap-button={showAlbum && (processing || (saved.length > 0 && !expanded)) ? "secondary" : "primary"}
        disabled={pending} aria-busy={pending} aria-expanded={expanded}
        aria-controls="busca-facial-evento" onClick={toggleSearch}>{processing ? "Gerenciar busca" : "Encontrar minhas fotos"}</button>}
      {browse && <button data-open-album="" type="button" data-ap-button={showAlbum && mode === "browse" && !selfieEnabled ? "primary" : "secondary"}
        aria-pressed={mode === "browse"} disabled={pending} aria-busy={pending} onClick={() => void openGallery("browse")}>
        {showAlbum ? "Todas as fotos" : "Ver álbum completo"}
      </button>}
      <button type="button" data-ap-button={showAlbum && mode === "saved" && !expanded ? "primary" : "secondary"}
        aria-pressed={mode === "saved"} disabled={pending} aria-busy={pending} onClick={() => void openGallery("saved")}>
        {showAlbum ? `Minhas fotos${loadingSaved || (processing && !saved.length) ? "" : ` (${saved.length})`}` : "Minhas fotos salvas"}
      </button>
      {job.state !== "idle" && job.unread && !(job.state === "ready" && job.found > 0) && <button type="button" data-ap-button="secondary" onClick={() => void acknowledge()}>
        Marcar aviso como lido
      </button>}
      {mode === "results" && <button type="button" data-ap-button="secondary" disabled={pending} aria-busy={pending} onClick={clear}>Fechar resultados</button>}
    </div>
    {selfieEnabled && <div id="busca-facial-evento" className={styles.searchPanel} hidden={!expanded}>
      {loadingOptIn && <p role="status">Carregando a busca…</p>}
      {withdrawn && <p role="status">Autorização retirada. Suas fotos salvas continuam disponíveis.</p>}
      {!showAlbum && optIn && !optIn.granted && <form className={styles.form} aria-busy={busy}
        onSubmit={event => { event.preventDefault(); void changeOptIn(true); }}>
        <label className={styles.consent}><input type="checkbox" name="autorizarBusca" checked={consent} disabled={busy}
          onChange={event => setConsent(event.target.checked)} aria-describedby="busca-facial-privacidade" required />
          <span>Autorizo o uso da minha imagem para buscar minhas fotos deste evento.</span></label>
        <p id="busca-facial-privacidade">A busca usa seu rosto. A selfie é descartada após a consulta e as fotos encontradas ficam salvas na sua conta.</p>
        <button type="submit" data-ap-button="secondary" disabled={busy || !consent}>Continuar</button>
      </form>}
      {showAlbum && <div role="status" aria-live="polite" aria-atomic="true">
        {searching && <p className={styles.searchStatus} ref={feedback}>Enviando a selfie… Aguarde a confirmação antes de sair.</p>}
      </div>}
      {!searching && optIn && canCapture && <form className={styles.form} onSubmit={search} aria-busy={busy}>
        {camera === "preview" && <p>Apareça sozinho na selfie.</p>}
        <video ref={video} className={styles.cameraPreview} hidden={camera === "off"} autoPlay muted playsInline
          aria-label="Prévia da câmera" onCanPlay={() => { if (stream.current) setCameraReady(true); }} />
        {camera === "opening" && <p role="status">Aguardando acesso à câmera…</p>}
        {showAlbum && camera === "preview" && <p id="busca-facial-privacidade">
          {!optIn.granted && "Ao tocar em “Tirar selfie e buscar”, você autoriza o reconhecimento facial neste álbum por 30 dias. "}
          A selfie é descartada após a busca e as fotos encontradas ficam salvas na sua conta.
        </p>}
        <div className={styles.actions}>
          <button type="submit" data-ap-button="secondary" aria-describedby={showAlbum && camera === "preview" ? "busca-facial-privacidade" : undefined}
            disabled={busy || camera === "opening" || (camera === "preview" && !cameraReady)}>
            {camera === "preview" ? captureAction : selfieAction}
          </button>
          {camera !== "off" && <button type="button" data-ap-button="secondary" onClick={closeCamera}>Cancelar câmera</button>}
        </div>
        {!showAlbum && !optIn.indexed && <p role="status">
          {selfieValidated ? "Selfie validada. " : "A validação só confere a selfie. "}
          A busca ainda não está disponível para esta conta neste álbum.
        </p>}
      </form>}
      {showAlbum && !searching && optIn?.granted && <div className={styles.form}>
        {unavailable && <p role="status" ref={!error ? feedback : undefined}>A busca ainda não está disponível. Você pode continuar em Todas as fotos.</p>}
        <p>Retirar a autorização interrompe a busca e mantém as fotos já salvas na sua conta.</p>
        <button type="button" data-ap-button="secondary" disabled={pending} aria-busy={pending} onClick={() => void changeOptIn(false)}>
          Retirar autorização
        </button>
      </div>}
    </div>}
    {loadingSaved && <p role="status">Carregando suas fotos salvas…</p>}
    {progress === "consent" && <p role="status">Atualizando sua autorização…</p>}
    {progress === "validate" && <p role="status">Validando a selfie…</p>}
    {progress === "search" && !showAlbum && <p role="status">Buscando suas fotos… A busca pode levar até 3 minutos.</p>}
    {showError && <p role="alert" ref={feedback}>{error}</p>}
    {!searching && mode !== "start" && <div className={styles.gallery}>
      <p role="status" ref={mode === "results" && !expanded && !error ? feedback : undefined}>{photos.length
        ? mode === "browse"
          ? `${photos.length} ${photos.length === 1 ? "foto disponível" : "fotos disponíveis"}`
          : mode === "results"
            ? `${photos.length} ${photos.length === 1 ? "foto encontrada e salva" : "fotos encontradas e salvas"} na sua conta`
            : `${photos.length} ${photos.length === 1 ? "foto salva" : "fotos salvas"} na sua conta`
        : mode === "browse" ? "Nenhuma foto foi disponibilizada neste álbum."
          : mode === "saved" ? processing ? "Quando a busca terminar, as fotos encontradas vão aparecer aqui."
            : "Você ainda não tem fotos salvas deste evento."
            : "Não encontramos fotos com essa selfie. Tente tirar outra foto."}</p>
      {showAlbum && mode === "saved" && !loadingSaved && !error && (!processing || saved.length > 0) && <p>
        {selfieEnabled ? "Aqui ficam as fotos encontradas pela selfie e as que você salva em Todas as fotos." :
          "Para guardar uma foto aqui, abra Todas as fotos, escolha a imagem e toque em Salvar foto."}
      </p>}
      {groups.map(({ label, items, offset }) => items.length > 0 && offset < visible && <Fragment key={label}>
        {label && <h3>{label} ({items.length})</h3>}
        <ul className={styles.grid} data-portraits={showAlbum || undefined} aria-label={label || "Fotos do evento"}>
        {items.slice(0, visible - offset).map((photo, index) => <li key={photo.id}>
          <button type="button" data-ap-control="thumbnail" className={styles.thumbnail} disabled={busy} onClick={() => openPhoto(photo)} aria-label={`Visualizar foto ${offset + index + 1}`}>
            {/* Images go through the signed member route without Next image caching. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.thumbnail} alt="" loading="lazy" />
          </button>
          <a href={photo.download} download>Baixar foto <span className="sr-only">{offset + index + 1}</span></a>
        </li>)}
        </ul>
      </Fragment>)}
      {visible < photos.length && <button type="button" data-ap-button="secondary" onClick={() => setVisible(visible + PAGE_SIZE)}>Carregar mais fotos</button>}
    </div>}
    <dialog ref={dialog} className={styles.dialog} aria-label="Visualização da foto" onClose={() => setSelected(null)}
      onCancel={event => { if (saving) event.preventDefault(); }}>
      {selected && <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={selected.thumbnail} alt="Foto do evento" />
        <div className={styles.actions}>
          <a href={selected.download} data-ap-button="primary" download>Baixar original</a>
          {(mode === "browse" || mode === "saved") && <button type="button" data-ap-button="secondary"
            disabled={saving || loadingSaved} onClick={() => void changeSavedPhoto(selected)}>
            {saving ? "Atualizando…" : selectedSaved ? "Remover dos salvos" : "Salvar foto"}
          </button>}
          <button type="button" data-ap-button="secondary" onClick={() => dialog.current?.close()} disabled={saving} aria-busy={saving}>Fechar</button>
        </div>
        {saveError && <p role="alert">{saveError}</p>}
      </>}
    </dialog>
  </section>
  </>;
}

"use client";

import { ChevronLeft, ChevronRight, ChevronUp, Minus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type PointerEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ActionButton, IconButton } from "./actions";

type Props = Omit<ComponentPropsWithoutRef<"dialog">,
  "open" | "onClose" | "onCancel" | "onClick" | "onFocusCapture" | "onKeyDown" | "onPointerDown" | "onPointerMove"
> & {
  dialogRef?: RefObject<HTMLDialogElement | null>;
  heading: string;
  closeLabel?: string;
  busy?: boolean;
  dismissOutside?: boolean;
  onClose?: () => void;
  onMinimize?: () => void;
  onRestore?: () => void;
  onStep?: (direction: -1 | 1) => void;
};

function move(dialog: HTMLDialogElement, x = 0, y = 0) {
  dialog.style.setProperty("--window-x", x + "px");
  dialog.style.setProperty("--window-y", y + "px");
}

/** Native focus trapping and Escape. Only the minimized controls leave the page subtree. */
export function GlassDialog({
  dialogRef, heading, children, closeLabel = "Fechar", busy = false, dismissOutside,
  onClose, onMinimize, onRestore, onStep, ...props
}: Props) {
  const local = useRef<HTMLDialogElement>(null);
  const ref = dialogRef ?? local;
  const title = useId();
  const [dock, setDock] = useState<HTMLElement | null>(null);
  const [large, setLarge] = useState(false);
  const minimizing = useRef(false);
  const outside = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef(0);

  useEffect(() => {
    if (!dock) return;
    return () => {
      if (!dock.hasChildNodes()) dock.remove();
    };
  }, [dock]);

  function reset() {
    if (ref.current) {
      move(ref.current);
      ref.current.querySelector("[data-window-content]")?.scrollTo(0, 0);
    }
    if (dock || document.activeElement === document.body) opener.current?.focus({ preventScroll: true });
    opener.current = null;
    setLarge(false);
    setDock(null);
    onClose?.();
  }

  function resize() {
    const element = ref.current;
    if (!element) return;
    move(element);
    setLarge(value => !value);
  }

  function minimize() {
    const element = ref.current;
    if (!element?.open || busy || minimizing.current) return;
    minimizing.current = true;
    function finish() {
      if (!element) return;
      element.inert = false;
      if (!element.open || !element.isConnected) return;
      element.close();
      if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
        opener.current = document.activeElement;
      }
      let host = document.getElementById("ap-window-dock");
      if (!host) {
        host = document.createElement("div");
        host.id = "ap-window-dock";
        document.body.append(host);
      }
      setDock(host);
      onMinimize?.();
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    element.inert = true;
    const motion = element.animate([{ transform: "translateY(36dvh) scale(.24)", opacity: 0 }],
      { duration: 230, easing: "cubic-bezier(.4,0,.8,.35)" });
    motion.onfinish = motion.oncancel = finish;
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button || event.pointerType !== "mouse" || (event.target as Element).closest("button")) return;
    const box = ref.current!.getBoundingClientRect();
    drag.current = {
      x: event.clientX - (box.left + box.width / 2 - document.documentElement.clientWidth / 2),
      y: event.clientY - (box.top + box.height / 2 - window.innerHeight / 2),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function reflect({ currentTarget: element, clientX, clientY, pointerType }: PointerEvent<HTMLDialogElement>) {
    if (pointerType !== "mouse" || frame.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (!element.open) return;
      const box = element.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
      const y = Math.min(1, Math.max(0, (clientY - box.top) / box.height));
      element.style.setProperty("--gleam", Math.round(x * 100) + "%");
      element.style.setProperty("--shine", Math.round(y * 100) + "%");
      element.style.setProperty("--mx", (x - .5) * 10 + "px");
      element.style.setProperty("--my", (y - .5) * 9 + "px");
    });
  }

  const zoomLabel = large ? "Voltar ao tamanho original" : "Ampliar";
  return <>
    <dialog ref={ref} {...props} aria-labelledby={props["aria-labelledby"] ?? (props["aria-label"] ? undefined : title)}
      data-ap-window="" data-large={large || undefined} onPointerMove={reflect}
      onFocusCapture={event => {
        if (event.currentTarget.open && dock) setDock(null);
      }}
      onCancel={event => { if (busy || minimizing.current) event.preventDefault(); }}
      onClose={() => {
        if (minimizing.current) { minimizing.current = false; return; }
        if (!ref.current?.open) reset();
      }}
      onPointerDown={event => { outside.current = event.target === event.currentTarget; }}
      onClick={event => {
        if (busy || minimizing.current) return;
        if (dismissOutside && outside.current && event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={event => {
        if (!onStep || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          (event.target as HTMLElement).closest("input,textarea,select,[contenteditable]")) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          if (!minimizing.current && !busy) onStep(event.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      <div data-window-bar="" onPointerDown={startDrag} onLostPointerCapture={() => { drag.current = null; }}
        onPointerMove={event => {
          const start = drag.current;
          if (start) move(ref.current!, event.clientX - start.x, event.clientY - start.y);
        }}
        onDoubleClick={event => { if (!(event.target as Element).closest("button")) resize(); }}>
        <div data-window-lights="" role="group" aria-label="Controles da janela">
          <button type="button" data-ap-control="window-close" aria-label={closeLabel} title="Fechar"
            {...(props.id && { command: "close", commandfor: props.id })}
            disabled={busy} onClick={event => {
              event.preventDefault();
              ref.current?.close();
            }}><span><X aria-hidden="true" /></span></button>
          <button type="button" data-ap-control="window-minimize" aria-label="Minimizar" title="Minimizar"
            disabled={busy} onClick={minimize}><span><Minus aria-hidden="true" /></span></button>
          <button type="button" data-ap-control="window-zoom" aria-label={zoomLabel} title={zoomLabel}
            aria-pressed={large} onClick={resize}><span>
              <svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" stroke="none"
                d={large ? "M6 6H1l5-5ZM7 7h5l-5 5Z" : "M2 2h6L2 8Zm8 8H4l6-6Z"} /></svg>
            </span></button>
        </div>
        <span id={title} data-window-title="">{heading}</span>
        {onStep && <div data-window-steps="" role="group" aria-label="Outros entregáveis">
          <button type="button" data-ap-control="window-prev" aria-label="Entregável anterior" onClick={() => onStep(-1)}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" data-ap-control="window-next" aria-label="Próximo entregável" onClick={() => onStep(1)}><ChevronRight aria-hidden="true" /></button>
        </div>}
      </div>
      <div data-window-content="" role="region" aria-labelledby={title} tabIndex={0}>{children}</div>
    </dialog>
    {dock && createPortal(<div data-ap-popup="mini" data-ap-interface="" data-ap-theme="sistema">
      <ActionButton variant="secondary" autoFocus aria-label={`Restaurar ${heading}`} onClick={() => {
        // Native close should return to a stable trigger, not the disappearing dock.
        opener.current?.focus({ preventScroll: true });
        ref.current?.showModal();
        onRestore?.();
      }}><ChevronUp aria-hidden="true" />{heading}</ActionButton>
      <IconButton aria-label={`Fechar ${heading}`} onClick={reset}><X aria-hidden="true" /></IconButton>
    </div>, dock)}
  </>;
}

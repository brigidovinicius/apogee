"use client";

import { useEffect, useRef } from "react";
import styles from "./guide.module.css";

const progressKey = "apogee:trilha:primeiro-deploy:v1";
const maxDocumentHeight = 40_000;
const sections = new Set(["primeira-versao", "infraestrutura", "valide-entrega", "catalogo"]);

export function EmbeddedGuide({ html, title }: { html: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const themeHost = frame.closest<HTMLElement>("[data-ap-theme]");
    let needsInitialJump = true;

    function jumpToSection() {
      const section = window.location.hash.slice(1);
      if (sections.has(section)) frame?.contentWindow?.postMessage({ type: "apogee-guide:jump", section }, "*");
    }

    function setTheme() {
      frame?.contentWindow?.postMessage({ type: "apogee-guide:theme", theme: themeHost?.dataset.apTheme }, "*");
    }

    function handleMessage(event: MessageEvent) {
      // Sandboxed srcdoc has an opaque origin. Verify the sending window as well.
      if (!frame || event.source !== frame.contentWindow || event.origin !== "null") return;
      const message = event.data;
      if (!message || typeof message !== "object") return;
      const canUseText = typeof message.text === "string" && message.text.length <= 12_000 && navigator.userActivation?.isActive;

      switch (message.type) {
        case "apogee-guide:ready": {
          let progress = "{}";
          try { progress = window.localStorage.getItem(progressKey) ?? progress; } catch {}
          frame.contentWindow?.postMessage({ type: "apogee-guide:init", progress }, "*");
          setTheme();
          break;
        }
        case "apogee-guide:save":
          if (typeof message.progress === "string" && message.progress.length <= 25_000) {
            try { window.localStorage.setItem(progressKey, message.progress); } catch {}
          }
          break;
        case "apogee-guide:resize":
          if (Number.isInteger(message.height) && message.height > 0 && message.height <= maxDocumentHeight) {
            frame.style.height = `${message.height}px`;
            if (needsInitialJump) {
              needsInitialJump = false;
              jumpToSection();
            }
          }
          break;
        case "apogee-guide:scroll":
          if (Number.isFinite(message.offset) && message.offset >= 0 && message.offset <= maxDocumentHeight) {
            const inset = message.center === true ? window.innerHeight / 2 : 32;
            if (sections.has(message.section)) window.history.replaceState(window.history.state, "", `#${message.section}`);
            window.scrollTo({ top: window.scrollY + frame.getBoundingClientRect().top + message.offset - inset });
          }
          break;
        case "apogee-guide:copy": {
          if (!Number.isSafeInteger(message.id)) break;
          const reply = (ok: boolean) => frame.contentWindow?.postMessage({ type: "apogee-guide:copied", id: message.id, ok }, "*");
          if (canUseText && navigator.clipboard) navigator.clipboard.writeText(message.text).then(() => reply(true), () => reply(false));
          else reply(false);
          break;
        }
        case "apogee-guide:download": {
          if (!canUseText) break;
          const url = URL.createObjectURL(new Blob([message.text], { type: "text/markdown;charset=utf-8" }));
          const link = document.createElement("a");
          link.href = url;
          link.download = "prd-apogee.md";
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
          break;
        }
      }
    }

    window.addEventListener("message", handleMessage);
    window.addEventListener("hashchange", jumpToSection);
    const themeObserver = new MutationObserver(setTheme);
    if (themeHost) themeObserver.observe(themeHost, { attributes: true, attributeFilter: ["data-ap-theme"] });
    frame.srcdoc = html;

    return () => {
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("hashchange", jumpToSection);
      themeObserver.disconnect();
    };
  }, [html]);

  return <iframe
    ref={ref}
    className={styles.document}
    title={title}
    sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
    referrerPolicy="no-referrer"
  />;
}

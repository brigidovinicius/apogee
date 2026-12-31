// Shared by the two self-contained HTML players, which cannot import React.
(() => {
  const dialog = document.querySelector("dialog[data-ap-window]");
  const bar = dialog.querySelector("[data-window-bar]");
  const restore = document.getElementById("restore-window");
  bar.insertAdjacentHTML("afterbegin", `
    <div data-window-lights role="group" aria-label="Controles da janela">
      <button type="button" data-ap-control="window-close" title="Fechar" aria-label="Fechar">
        <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8m-8 0 8-8"/></svg></span>
      </button>
      <button type="button" data-ap-control="window-minimize" title="Minimizar" aria-label="Minimizar">
        <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg></span>
      </button>
      <button type="button" data-ap-control="window-zoom" title="Ampliar" aria-label="Ampliar" aria-pressed="false">
        <span><svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" stroke="none" d="M2 2h6L2 8Zm8 8H4l6-6Z"/></svg></span>
      </button>
    </div>`);
  const [close, minimize, zoom] = bar.querySelectorAll("button");
  const resize = expanded => {
    dialog.toggleAttribute("data-large", expanded);
    zoom.setAttribute("aria-pressed", String(expanded));
    zoom.title = expanded ? "Voltar ao tamanho original" : "Ampliar";
    zoom.setAttribute("aria-label", zoom.title);
  };
  close.onclick = () => dialog.close();
  zoom.onclick = () => resize(!dialog.hasAttribute("data-large"));
  minimize.onclick = () => {
    dialog.close();
    restore.hidden = false;
    restore.focus();
  };
  restore.onclick = () => dialog.showModal();
  dialog.addEventListener("focusin", () => { restore.hidden = true; });
  dialog.addEventListener("close", () => {
    if (restore.hidden && !dialog.open) resize(false);
  });
  let drag;
  bar.onpointerdown = event => {
    if (event.button || event.pointerType !== "mouse" || event.target.closest("button")) return;
    const rect = dialog.getBoundingClientRect();
    drag = [event.clientX - rect.left + (innerWidth - rect.width) / 2,
      event.clientY - rect.top + (innerHeight - rect.height) / 2];
    bar.setPointerCapture(event.pointerId);
  };
  bar.onlostpointercapture = () => { drag = null; };
  bar.onpointermove = event => {
    if (!drag) return;
    dialog.style.setProperty("--window-x", event.clientX - drag[0] + "px");
    dialog.style.setProperty("--window-y", event.clientY - drag[1] + "px");
  };
})();

// Keep the keyboard shortcut available while the Next.js client is still loading.
const skipLinkScript = `
  document.getElementById("apogee-skip-link")?.addEventListener("click", (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const target = document.getElementById("experiencia");
    if (!target) return;
    event.preventDefault();
    const destination = new URL(window.location.href);
    destination.hash = "experiencia";
    // Next integrates native pushState with its router, preserving Back content.
    if (destination.href !== window.location.href) window.history.pushState(null, "", destination.href);
    target.setAttribute("tabindex", "-1");
    target.scrollIntoView({ block: "start", behavior: "instant" });
    target.focus({ preventScroll: true });
  });
`;

export function SkipLink() {
  return (
    <>
      <a id="apogee-skip-link" className="skip-link" href="#experiencia">Pular para o conteúdo</a>
      <script dangerouslySetInnerHTML={{ __html: skipLinkScript }} />
    </>
  );
}

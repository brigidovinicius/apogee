// Build an optional projection view. Keep the source file byte-identical for the original view.
export function projection(source: string, player: string) {
  const cut = player.indexOf("</style>") + "</style>".length;
  const gallery = new Map<string, number>();
  const fonts: string[] = [];
  // Inter and the cover logos load first. Defer the unused decorative typefaces
  // and the repeated timeline and gallery assets until the controls are ready.
  const lighter = source
    .replace(/@font-face\{font-family:"(?:Pinyon Script|Playfair Display)";[^}]+\}/g, face => {
      fonts.push(face);
      return "";
    })
    .replace(/(<(?:span class="lg[^>]*>|figure class="(?:fs-item|caso-midia)[^>]*>)<img )src="(data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+)"/g,
      (_, tag: string, url: string) => {
        if (!gallery.has(url)) gallery.set(url, gallery.size);
        return `${tag}data-photo="${gallery.get(url)}"`;
      });
  const images = Array.from(gallery, ([url, n]) =>
    `<script>document.querySelectorAll('img[data-photo="${n}"]').forEach(img=>img.src="${url}")</script>`
  ).join("\n");
  return lighter.replace("</head>", () => player.slice(0, cut) + "\n</head>")
    .replace("</body>", () => player.slice(cut) + "\n" + images + "\n<style>" + fonts.join("\n") + "</style>\n</body>");
}

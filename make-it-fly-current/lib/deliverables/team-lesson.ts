export const teamLessonPath = "/membros/trilha/implementacao/aula-interativa";

// Only the inline script of the reviewed, self-contained lesson may run.
export const teamLessonHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-X/3b7LVCPY0YTeDNp8K9v1y2i5hnXHuWW9LZD2V3ZXg='; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
} as const;

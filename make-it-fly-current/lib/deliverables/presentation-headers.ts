// Shared with Next headers, which take precedence over the response from the route.
export const presentationHeaders = {
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'; sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox",
} as const;

export const guestPresentationHeaders = {
  ...presentationHeaders,
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": presentationHeaders["Content-Security-Policy"].replace("frame-ancestors 'self'", "frame-ancestors 'none'"),
} as const;

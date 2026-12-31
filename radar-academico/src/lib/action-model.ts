// Both web containers share the private apogee_radar_bridge network.
// Use the unique container name: "web" is also an alias for the Radar itself.
const site = "http://apogee-site-web-1:3000";

export async function readActionModel(): Promise<"A" | "B" | "C"> {
  let origin = site;
  if (process.env.NODE_ENV === "development") {
    const port = process.env.APOGEE_SITE_PORT;
    if (!port || !/^\d{1,5}$/.test(port)) return "C";
    origin = "http://127.0.0.1:" + port;
  }
  try {
    const response = await fetch(origin + "/api/design/botoes", {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(800),
    });
    if (!response.ok) return "C";
    const { model } = await response.json();
    if (model === "A" || model === "B" || model === "C") return model;
  } catch {
    // A site release or a network timeout must not prevent access to the panel.
  }
  return "C";
}

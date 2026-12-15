export const PATH = "/eventos/out-of-office";
export const URL_EVENT = "https://www.apogee.community" + PATH;
export const START = "2026-12-18T10:00:00-03:00";
export const END = "2026-12-18T22:00:00-03:00";
export const DEADLINE = START;

export const PLACE = "Portofino Vino e Mar";
export const ADDRESS = "Rod. Gilson da Costa Xavier, 51, Santo Antônio de Lisboa, Florianópolis, SC";
export const MAP = "https://www.google.com/maps/search/?api=1&query=-27.5067876%2C-48.520977099999996&query_place_id=ChIJFwYWpLdHJ5UR2KyiMud7IaI";
export const LUMA_URL = "https://luma.com/nxiqtlnj";
export const LUMA_EMBED = "https://luma.com/embed/event/evt-GkylbW6hhUb6EF1/simple";
export const ART = "https://images.lumacdn.com/uploads/2i/5e6af97f-1a77-423d-838d-6e454d8fc07f.jpg";
export const SCHEDULE = [
  ["10h", "Welcome"],
  ["10h20", "The Agent Era: From Idea to Execution"],
  ["11h10", "Builders Showcase"],
  ["11h40", "Lunch Break"],
  ["13h45", "Build Session: Grok Bot & Cowork"],
  ["16h", "Demo Session"],
  ["16h30", "Sunset Party"],
] as const;

export function eventTiming(now = Date.now()) {
  return { open: now < Date.parse(DEADLINE), past: now >= Date.parse(END) };
}

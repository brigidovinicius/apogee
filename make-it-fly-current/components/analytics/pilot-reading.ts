import { isPageEvent, pageModels } from "@/lib/page-contract";
import { contentPages, isContentSignal } from "@/lib/content-contract";
import { isPilotEvent, pilotPages, type PilotDevice, type PilotEvent } from "@/lib/pilot-contract";

export function createPilotReading(page: string, device: PilotDevice, send: (event: PilotEvent) => void) {
  const content = contentPages[page];
  const model = pageModels[page];
  const spec = model ?? content ?? pilotPages[page];
  const sent = new Set<string>();
  let ended = false, last = "", active = 0;
  let center = "", centeredAt = 0;
  const starts = new Map<string, number>();
  function emit(event: PilotEvent["event"], target = "page") {
    const row = { page, device, event, target };
    const key = event + "/" + target;
    if (ended || !(model ? isPageEvent(row) : content ? isContentSignal(row) : isPilotEvent(row)) || (event !== "attempt" && event !== "repeat" && event !== "result" && sent.has(key))) return false;
    sent.add(key);
    send(row);
    return true;
  }
  function expose(target: string, assisted = false) {
    if (!emit("exposure", target)) return;
    if (assisted) emit("assisted", target);
    if (spec.actions[target]?.[2]) emit("goal_seen");
  }
  function act(target: string) {
    if (Object.hasOwn(spec.actions,target)) expose(target, true);
    if (sent.has("click/" + target)) { emit("repeat", target); return; }
    if (!emit("click", target)) return;
    emit("any_click");
    if (spec.actions[target]?.[2]) emit("goal");
  }
  function signal(value: string) {
    if (!emit("signal", value) || !spec.minimal) return;
    if (value === "available") emit("goal_seen");
    if ((page === "P036" && (value === "start" || value === "google")) ||
        (page === "P043" && (value === "submit" || value === "google"))) {
      emit("signal", "available"); emit("goal_seen"); emit("goal");
    }
  }
  function interrupt() { starts.clear(); center = ""; }
  return {
    open(origin: string) { emit("view"); emit("arrival", origin); },
    expose, act, signal, interrupt,
    result(key:string) { emit("result",key); },
    present(key: string) { emit("present",key); },
    navigate(destination: string) { emit("navigation", destination); },
    checkout() {
      if (page !== "P010" && page !== "P027") return;
      act("annual.pay"); emit("attempt", "annual.pay");
    },
    tick(now: number, elapsed: number, sections: string[], primary: string, depth: number | null) {
      if (spec.minimal || ended) return;
      emit("reading");
      if (content?.finish) emit("goal_seen");
      active += Math.max(0, Math.min(500, elapsed));
      for (const t of [15, 30, 60]) if (active >= t * 1000) emit("focus", String(t));
      if (depth !== null) {
        emit("scrollable");
        for (const mark of [25,50,75,100]) if (depth >= mark - 0.5) emit("depth",String(mark));
      }
      for (const key of starts.keys()) if (!sections.includes(key)) starts.delete(key);
      for (const key of sections) {
        if (!starts.has(key)) starts.set(key, now);
        if (now - starts.get(key)! >= 500 && emit("section", key) && content?.finish && key === "end") emit("goal");
      }
      if (primary !== center) { center = primary; centeredAt = now; }
      if (center && sent.has("section/" + center)) {
        last = center;
        if (now - centeredAt >= 5000) emit("pause", center);
      }
    },
    end() {
      if (last && emit("last", last) && !sent.has("any_click/page")) emit("quiet", last);
      ended = true;
    },
  };
}

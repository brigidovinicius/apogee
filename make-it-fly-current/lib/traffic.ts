export const trafficLabels = {
  human: "Humano provável",
  bot: "Automação identificada",
  suspect: "Automação suspeita",
  unknown: "Inconclusivo",
  internal: "Teste interno",
} as const;
export type Traffic = keyof typeof trafficLabels;
export const trafficKinds = Object.keys(trafficLabels) as Traffic[];
export type TrafficVersion = 1 | 2 | 3 | 4;
export const isTraffic = (value: unknown): value is Traffic =>
  typeof value === "string" && Object.hasOwn(trafficLabels, value);

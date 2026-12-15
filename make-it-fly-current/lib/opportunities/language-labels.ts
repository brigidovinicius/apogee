import { LANGUAGE_LEVELS, RADAR_LANGUAGES, type RadarPreferences } from "./radar-preferences";

export function languageLabels(languages: RadarPreferences["languages"]) {
  if (!languages) return [];
  return (Object.keys(RADAR_LANGUAGES) as (keyof typeof RADAR_LANGUAGES)[]).flatMap(code => {
    const level = languages[code];
    if (typeof level !== "string" || !Object.hasOwn(LANGUAGE_LEVELS, level)) return [];
    return [`${RADAR_LANGUAGES[code]} · ${LANGUAGE_LEVELS[level]}`];
  });
}

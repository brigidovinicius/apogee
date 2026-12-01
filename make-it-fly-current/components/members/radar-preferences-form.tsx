"use client";

import { useActionState } from "react";
import { saveRadarPreferences } from "@/app/membros/oportunidades/preferencias/actions";
import { BRAZILIAN_STATE_CODES } from "@/lib/opportunities/location";
import { OPPORTUNITY_CATEGORIES } from "@/lib/opportunities/vocabulary";
import {
  RADAR_EMAIL_OPTIONS, RADAR_FORMATS,
  type RadarEmail, type RadarPreferences,
} from "@/lib/opportunities/radar-preferences";
import styles from "./radar-personalization.module.css";
import { PreferenceOptions } from "./preference-options";

export function RadarPreferencesForm({ settings, email, canEnableEmail }: {
  settings: RadarPreferences; email: RadarEmail; canEnableEmail: boolean;
}) {
  const [state, action, pending] = useActionState(saveRadarPreferences, {});
  return <form className={styles.form} action={action}>
    <fieldset className={styles.group}>
      <legend>Quais tipos de oportunidade você quer ver?</legend>
      <PreferenceOptions name="categories"
        options={OPPORTUNITY_CATEGORIES.map(({ id, label }) => [id, label])} checked={settings.categories} />
    </fieldset>
    <fieldset className={styles.group}>
      <legend>Onde você consegue participar?</legend>
      <div className={styles.fields}>
        <label>Modalidade
          <select name="format" defaultValue={settings.format}>
            {Object.entries(RADAR_FORMATS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Estado
          <select name="state" defaultValue={settings.stateCode ?? ""}>
            <option value="">Selecione</option>
            {BRAZILIAN_STATE_CODES.map(code => <option key={code}>{code}</option>)}
          </select>
        </label>
        <label>Cidade (opcional)
          <input name="city" maxLength={80} defaultValue={settings.cityName ?? ""} />
        </label>
      </div>
    </fieldset>
    {(canEnableEmail || email !== "off") && <label className={styles.mail}>Avisos por e-mail
      <select name="email" defaultValue={email}>
        {Object.entries(RADAR_EMAIL_OPTIONS).filter(([key]) => canEnableEmail || key === email || key === "off")
          .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      {!canEnableEmail && <small>O envio está temporariamente pausado.</small>}
    </label>}
    {state.error && <p className={styles.error} role="alert">{state.error}</p>}
    <button type="submit" data-ap-button="primary" disabled={pending}>
      {pending ? "Salvando…" : "Salvar preferências"}
    </button>
  </form>;
}

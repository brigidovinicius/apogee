"use client";

import { useActionState, useState, type FormEvent } from "react";
import { saveProfileAnswers } from "@/app/membros/perfil/radar/actions";
import {
  LANGUAGE_LEVELS, RADAR_LANGUAGES,
  PRIMARY_PROFILE_INTERESTS, PROFILE_INTERESTS, RADAR_PROFILES, RADAR_STAGES, WORK_AREAS,
  RADAR_PROFILE_REQUIRED_MESSAGE, type RadarPreferences,
} from "@/lib/opportunities/radar-preferences";
import { PreferenceOptions } from "./preference-options";
import styles from "./radar-personalization.module.css";

const primaryKeys = new Set<string>(PRIMARY_PROFILE_INTERESTS);
const primaryInterests = PRIMARY_PROFILE_INTERESTS.map(key => [key, PROFILE_INTERESTS[key]] as const);
const additionalInterests = Object.entries(PROFILE_INTERESTS).filter(([key]) => !primaryKeys.has(key));

type Language = keyof typeof RADAR_LANGUAGES;
const languageCodes = Object.keys(RADAR_LANGUAGES) as Language[];

function LanguageLevels({ languages }: Pick<RadarPreferences, "languages">) {
  const visible = (code: Language) => ["pt", "en", "es"].includes(code) || Boolean(languages?.[code]);
  const additional = languageCodes.filter(code => !visible(code));
  const fields = (codes: Language[]) => <div className={`${styles.fields} ${styles.languageFields}`}>
    {codes.map(code => <label key={code}>{RADAR_LANGUAGES[code]}
      <select name={`language-${code}`} defaultValue={languages?.[code] ?? ""}>
        <option value="">Não informado</option>
        {Object.entries(LANGUAGE_LEVELS).map(([level, label]) => <option key={level} value={level}>{label}</option>)}
      </select>
    </label>)}
  </div>;

  return <fieldset className={styles.question} aria-describedby="language-hint">
    <legend>Idiomas e níveis (opcional)</legend>
    <input type="hidden" name="languagesPresent" value="1" />
    <div className={styles.questionBody}>
      <p id="language-hint" className={styles.questionHint}>
        Se preencher, inclua todos os idiomas que conhece. O Radar deixa de recomendar oportunidades que exigem idiomas fora da sua lista.
      </p>
      {fields(languageCodes.filter(visible))}
      {additional.length > 0 && <details className={styles.moreInterests}>
        <summary data-ap-button="secondary">Ver mais idiomas</summary>
        {fields(additional)}
      </details>}
    </div>
  </fieldset>;
}

export function MemberProfileQuestions({ settings, required, onboardingNext }: {
  settings: RadarPreferences; required: boolean; onboardingNext?: string;
}) {
  const [state, submit, pending] = useActionState(saveProfileAnswers, {});
  const [selectionError, setSelectionError] = useState(false);
  const [workArea, setWorkArea] = useState(settings.workArea ?? "");

  function checkRequiredAnswers(event: FormEvent<HTMLFormElement>) {
    if (!required) return;
    const data = new FormData(event.currentTarget);
    const incomplete = !data.has("profiles") || !data.has("interests");
    setSelectionError(incomplete);
    if (incomplete) event.preventDefault();
  }

  const error = selectionError ? RADAR_PROFILE_REQUIRED_MESSAGE : state.error;
  return <form className={`${styles.form} ${styles.profileQuestions}`} action={submit} onSubmit={checkRequiredAnswers}>
    {onboardingNext && <input type="hidden" name="next" value={onboardingNext} />}

    <fieldset className={styles.question}>
      <legend>Como você se descreve hoje?</legend>
      <div className={styles.questionBody}>
        <p className={styles.questionHint}>Marque todas as opções que combinam com seu momento.</p>
        <PreferenceOptions name="profiles" options={Object.entries(RADAR_PROFILES)} checked={settings.profiles} />
      </div>
    </fieldset>

    <fieldset className={styles.question}>
      <legend>Quais assuntos mais te interessam?</legend>
      <div className={styles.questionBody}>
        <p className={styles.questionHint}>Escolha os temas que você gosta de acompanhar.</p>
        <PreferenceOptions name="interests" options={primaryInterests} checked={settings.interests} />
        <details className={styles.moreInterests} open={settings.interests.some(key => !primaryKeys.has(key))}>
          <summary data-ap-button="secondary">Ver mais assuntos</summary>
          <PreferenceOptions name="interests" options={additionalInterests} checked={settings.interests} />
        </details>
      </div>
    </fieldset>

    <fieldset className={styles.question}>
      <legend>Em que área você trabalha atualmente?</legend>
      <div className={`${styles.questionBody} ${styles.fields}`}>
        <label>Área de trabalho (opcional)
          <select name="workArea" value={workArea} onChange={event => setWorkArea(event.target.value as typeof workArea)}>
            <option value="">Prefiro não informar</option>
            {Object.entries(WORK_AREAS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {workArea !== "notWorking" && <>
          <label>Empresa ou organização (opcional)
            <input name="employer" maxLength={100} defaultValue={settings.employer ?? ""} autoComplete="organization" />
          </label>
          <label>Cargo (opcional)
            <input name="jobTitle" maxLength={100} defaultValue={settings.jobTitle ?? ""} autoComplete="organization-title" />
          </label>
        </>}
        {workArea === "other" && <label>Qual área? (opcional)
          <input name="workAreaOther" maxLength={80} defaultValue={settings.workAreaOther ?? ""} />
        </label>}
      </div>
    </fieldset>

    <fieldset className={styles.question}>
      <legend>Qual é sua formação ou o que você estuda?</legend>
      <div className={`${styles.questionBody} ${styles.fields}`}>
        <label>Instituição de ensino (opcional)
          <input name="institution" maxLength={100} defaultValue={settings.institution ?? ""} />
        </label>
        <label>Curso ou área de estudo (opcional)
          <input name="course" maxLength={100} defaultValue={settings.course} placeholder="Ex.: Ciência da Computação" />
        </label>
        <label>Etapa da formação (opcional)
          <select name="stage" defaultValue={settings.stage}>
            <option value="">Prefiro não informar</option>
            {Object.entries(RADAR_STAGES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
    </fieldset>

    <LanguageLevels languages={settings.languages} />

    <p className={styles.questionHint}>Para administrar e melhorar a Apogee, gestores verificados podem consultar suas respostas, favoritos, agenda do Radar, itens de coleções privadas e compartilhadas, participações e fotos salvas, inclusive registros anteriores. Esses acessos ficam registrados.</p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <button type="submit" data-ap-button="primary" disabled={pending} aria-busy={pending}>
      {pending ? "Salvando…" : onboardingNext ? "Concluir perfil e entrar" : "Salvar meu perfil"}
    </button>
  </form>;
}

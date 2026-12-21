"use client";

import { useState } from "react";
import { CreationScene } from "@/components/home/creation/creation-scene";
import { PLACE, START } from "@/lib/eventos/out-of-office/event";
import type { Survey } from "@/lib/surveys/contract";
import { SurveyForm } from "./survey-form";
import styles from "./out-of-office.module.css";

export function OutOfOfficeSurvey({ survey }: { survey: Survey }) {
  // Replay the home entrance once without the consent overlay in front of it.
  const [started, setStarted] = useState(false);
  return <main id="experiencia" tabIndex={-1} aria-labelledby="survey-title" className={styles.layout}>
    <header className={styles.lead}>
      <div className={styles.intro}>
        <h1 id="survey-title" data-ap-title="">{survey.title}</h1>
        <p>Obrigado pela sua participação!!!</p>
      </div>
      <div className={styles.hands} data-creation-home="">
        <CreationScene key={started ? "started" : "intro"} caption={<div className={styles.caption}>
          <p><time dateTime={START}>18 de dezembro de 2026</time><br />{PLACE}</p>
          <span data-ap-signature="" lang="en">Building<br />the future</span>
        </div>} />
      </div>
    </header>
    <section className={styles.body} aria-label="Formulário da pesquisa">
      <SurveyForm survey={survey} guided onStart={() => setStarted(true)} />
    </section>
  </main>;
}

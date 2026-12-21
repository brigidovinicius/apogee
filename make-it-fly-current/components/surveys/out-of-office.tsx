import { CreationScene } from "@/components/home/creation/creation-scene";
import { Pause, Play } from "lucide-react";
import { PLACE, START } from "@/lib/eventos/out-of-office/event";
import type { Survey } from "@/lib/surveys/contract";
import { SurveyForm } from "./survey-form";
import styles from "./out-of-office.module.css";

export function OutOfOfficeSurvey({ survey }: { survey: Survey }) {
  return <main id="experiencia" tabIndex={-1} aria-labelledby="survey-title" className={styles.layout}>
    <header className={styles.lead}>
      <div className={styles.intro}>
        <h1 id="survey-title" data-ap-title="">{survey.title}</h1>
        <p>Obrigado pela sua participação!!!</p>
      </div>
      <div className={styles.hands} data-creation-home="">
        <CreationScene caption={<div className={styles.caption}>
          <p><time dateTime={START}>18 de dezembro de 2026</time><br />{PLACE}</p>
          <span data-ap-signature="" lang="en">Building<br />the future</span>
        </div>} />
        <button className={styles.motion} type="button" data-hands-toggle="" data-ap-button="secondary"
          data-ap-icon-only="" aria-label="Iniciar animação das mãos" disabled>
          <Pause size={16} aria-hidden="true" />
          <Play size={16} aria-hidden="true" />
        </button>
      </div>
    </header>
    <section className={styles.body} aria-label="Formulário da pesquisa">
      <SurveyForm survey={survey} guided />
    </section>
  </main>;
}

import { StatePanel } from "@/components/ui/state-panel";
import styles from "@/components/members/member-workspace.module.css";

export default function RadarLoading() {
  return (
    <div className={styles.workspace}>
      <div className={styles.radarLoading}>
        <StatePanel
          title="Preparando o Radar"
          description="Estamos carregando a área de oportunidades."
          busy
        />
      </div>
    </div>
  );
}

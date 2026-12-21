import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AreaIcon } from "@/components/site/area-icon";
import { educationTracks, type EducationTrack } from "@/lib/deliverables/education-tracks";
import styles from "./tracks.module.css";

export function TrackHeader({ track, backToChapters = false }: { track: EducationTrack; backToChapters?: boolean }) {
  const { artwork, name } = educationTracks[track];
  return (
    <header className={styles.banner} data-member-hero={artwork}>
      <div>
        <Link data-ap-button="secondary" href={backToChapters ? educationTracks[track].href : "/membros/trilha"}>
          <ArrowLeft size={16} aria-hidden="true" /> {backToChapters ? "Todos os capítulos" : "Todas as trilhas"}
        </Link>
        <h1 data-ap-title="">{name}</h1>
      </div>
      <span className={styles.illustration}><AreaIcon area={artwork} /></span>
    </header>
  );
}

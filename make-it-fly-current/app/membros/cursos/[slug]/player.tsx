"use client";
import { useState } from "react";
import type { Lesson } from "@/lib/courses/catalog";
import styles from "./course.module.css";

export function CoursePlayer({ lessons, base, admin, track = false }: { lessons: Lesson[]; base: string; admin: boolean; track?: boolean }) {
  const asset = (key: string) => base + "/" + key + (track ? "?trilha=1" : "");
  const [id,select] = useState(lessons[0].id);
  const lesson = lessons.find(item => item.id === id) ?? lessons[0];
  return <div className={styles.player}>
    <div className={styles.lesson}>
      <p className={styles.details}>Módulo {lesson.module} · Aula {lesson.position}</p>
      <h3>{lesson.title}</h3>
      <video data-pilot-lesson={lesson === lessons[0] ? "first" : "other"} key={lesson.video.id} controls playsInline preload="metadata" aria-label={lesson.title}
        src={asset(lesson.video.id)}>
        {lesson.captions && <track kind="captions" label="Português" srcLang="pt-BR" src={asset(lesson.captions.id)} />}
      </video>
      {lesson.materials.length > 0 && <div className={styles.files}>
        {lesson.materials.map(file => <a key={file.id} href={asset(file.id)} data-ap-button="secondary" download={file.name}>
          Baixar {file.name}
        </a>)}
      </div>}
    </div>
    <nav className={styles.program} aria-label="Programa do curso">
      {lessons.map((item,i) => <div key={item.id}>
        {lessons[i-1]?.module !== item.module && <h3>Módulo {item.module}</h3>}
        <button data-pilot-select={i === 0 ? "first" : "other"} data-ap-button="secondary" type="button" aria-current={lesson.id === item.id ? "step" : undefined} onClick={() => select(item.id)}>
          {item.position}. {item.title}{admin && !item.ready && " · Rascunho"}
        </button>
      </div>)}
    </nav>
  </div>;
}

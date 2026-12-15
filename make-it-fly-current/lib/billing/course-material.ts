import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The test package never ships with the application. Real lessons need their
// own reviewed manifest and storage before the public offer can be activated.
export function localCourseLesson() {
  return process.env.APOGEE_COURSE_FIXTURE === "1" &&
    process.env.APOGEE_LOCAL_PREVIEW === "1" && process.env.STRIPE_MODE === "test" &&
    process.env.BETTER_AUTH_URL === "http://127.0.0.1:4381" &&
    new URL(process.env.DATABASE_URL ?? "about:blank").hostname === "127.0.0.1";
}

const assets = new Map([
  ["aula.mp4", "video/mp4"],
  ["roteiro.txt", "text/plain; charset=utf-8"],
  ["exercicio.csv", "text/csv; charset=utf-8"],
]);

export async function courseMaterial(asset: string) {
  const type = assets.get(asset);
  if (!type || !localCourseLesson()) return null;
  try {
    const content = await readFile(join(process.cwd(), "course-fixture", asset));
    return { content, type };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

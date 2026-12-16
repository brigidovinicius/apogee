// Shared with the uploader. Private paths and authorization stay on the server.
export const partSize = 2 * 1024 * 1024;
export const maxMaterials = 8;
export const maxBytes = { mp4: 2 ** 31, vtt: 2 ** 21, pdf: 2 ** 25, txt: 2 ** 25, csv: 2 ** 25 };
export type Extension = keyof typeof maxBytes;
export type Media = { id: string; name: string; size: number; ext: Extension };
export type Lesson = {
  id: string; module: number; position: number; title: string; ready: boolean; track?: boolean;
  video: Media; captions?: Media; materials: Media[];
};
export type Library = { revision: number; lessons: Lesson[] };
export function inTeamTrack(item: Lesson) {
  return item.ready && item.track === true && item.module >= 1 && item.module <= 3;
}

export function lessonFiles(item: Lesson) {
  return [item.video, ...(item.captions ? [item.captions] : []), ...item.materials];
}

// The annual entitlement is checked separately. A stored lesson or published
// activity can be reviewed by editors before its chapter opens to subscribers.
export function chapterReleased(chapter: number) {
  return chapter === 2;
}

export function canOpenChapter(chapter: number, role: string) {
  return chapterReleased(chapter) || role === "admin";
}

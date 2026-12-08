function ease(value: number) {
  const progress = Math.min(1, Math.max(0, value));
  return progress * progress * (3 - 2 * progress);
}

function setFrameProperty(scene: HTMLElement, property: string, value: number) {
  const next = value.toFixed(3);
  if (scene.style.getPropertyValue(property) !== next) scene.style.setProperty(property, next);
}

export function paintRedBullFrame(scene: HTMLElement, progress: number) {
  setFrameProperty(scene, "--first-offset", 1 - ease(progress / .88));
  setFrameProperty(scene, "--second-offset", 1 - ease((progress - .045) / .89));
  setFrameProperty(scene, "--can-offset", 1 - ease((progress - .055) / .945));
  setFrameProperty(scene, "--spot", ease((progress - .14) / .86));
}

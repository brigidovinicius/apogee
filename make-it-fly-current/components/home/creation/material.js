import { createApogeeStarLight } from "./star-light";

// Only the local reflection on the fingers needs WebGL. Scroll shading is a DOM layer.
export function createApogeeMaterial(canvas, onReady) {
  const gl = canvas.getContext("webgl", {
    alpha: true, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const light = createApogeeStarLight(gl, onReady);
  if (!light) return null;
  let drawn = false;
  return {
    get hasRelief() { return light.ready; },
    resize(width, height) {
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25, 1024 / width, Math.sqrt(410000 / (width * height)));
      const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
      if (w === canvas.width && h === canvas.height) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      drawn = false;
    },
    draw(layout, poses, energy) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      light.draw(layout, poses, energy * .9, energy);
      drawn = true;
    },
    clear() {
      if (drawn) gl.clear(gl.COLOR_BUFFER_BIT);
      drawn = false;
    },
    dispose() { light.dispose(); },
  };
}

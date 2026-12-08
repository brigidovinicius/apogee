import { createApogeeStarLight } from "./star-light";

// A transparent WebGL layer renders the fingertip light and the paper’s closing shade.
// The painted figures, the typography and the brand mark are still normal DOM layers.
export function createApogeeMaterial(canvas, onLightReady) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: false });
  if (!gl) return null;

  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  const geometry = gl.createBuffer();
  if (!vertex || !fragment || !program || !geometry) return null;

  let starLight = null;
  function dispose() {
    starLight?.dispose();
    if (gl.isContextLost()) return;
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.deleteBuffer(geometry);
  }

  gl.shaderSource(vertex, `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = (position + 1.0) * .5;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `);
  // The paper stays quiet behind the two painted arms. A soft shade at the very
  // bottom joins the frame to the Radar as the user finishes the native scroll.
  gl.shaderSource(fragment, `
    precision mediump float;
    varying vec2 uv;
    uniform float progress;
    void main() {
      float edge = 1.0 - smoothstep(0.0, .36, uv.y);
      float opacity = progress * edge * .12;
      gl_FragColor = vec4(vec3(.025, .075, .137) * opacity, opacity);
    }
  `);

  gl.compileShader(vertex);
  gl.compileShader(fragment);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const scroll = gl.getUniformLocation(program, "progress");

  starLight = createApogeeStarLight(gl, onLightReady);
  return {
    get hasRelief() { return Boolean(starLight?.ready); },
    resize(width, height) {
      const ratio = Math.min(1.4, window.devicePixelRatio || 1, 1150 / width, Math.sqrt(640000 / (width * height)));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
    },
    draw(progress, layout, poses, skin, steel) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(scroll, progress);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      starLight?.draw(layout, poses, skin, steel);
    },
    dispose,
  };
}

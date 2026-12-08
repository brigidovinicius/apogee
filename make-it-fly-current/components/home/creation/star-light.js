// A second pass in the transition's existing WebGL context, limited to the painted fingers.
export function createApogeeStarLight(gl, onReady) {
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  let ready = false;
  let disposed = false;
  function dispose() {
    disposed = true;
    if (gl.isContextLost()) return;
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
    gl.deleteTexture(texture);
  }
  if (!vertex || !fragment || !program || !buffer || !texture) {
    dispose();
    return null;
  }

  gl.shaderSource(vertex, `
    attribute vec2 corner;
    uniform vec2 stage;
    uniform vec2 artOffset;
    uniform float artScale;
    uniform vec2 horizontalBounds;
    uniform vec2 pivot;
    uniform mat4 pose;
    varying vec2 mapUV;
    varying vec2 fromStar;
    void main() {
      vec2 point = vec2(mix(horizontalBounds.x, horizontalBounds.y, corner.x), mix(354., 510., corner.y));
      vec4 posed = pose * vec4((point - pivot) * artScale, 0., 1.);
      posed.xy += (artOffset + pivot * artScale) * posed.w;
      gl_Position = vec4(2. * posed.x / stage.x - posed.w, posed.w - 2. * posed.y / stage.y, 0., posed.w);
      fromStar = (posed.xy / posed.w - stage * .5) / artScale;
      mapUV = (point - vec2(480., 354.)) / vec2(640., 156.);
    }`);
  gl.shaderSource(fragment, `
    precision mediump float;
    uniform sampler2D relief;
    uniform float metal;
    uniform float intensity;
    varying vec2 mapUV;
    varying vec2 fromStar;
    void main() {
      vec4 sampleData = texture2D(relief, mapUV);
      vec2 slopes = sampleData.rg * 2. - 1.;
      vec3 normal = normalize(vec3(slopes, sqrt(max(.002, 1. - dot(slopes, slopes)))));
      vec3 incident = normalize(vec3(-fromStar, 48.));
      vec3 halfway = normalize(incident + vec3(0., 0., 1.));
      float facing = max(0., dot(normal, incident));
      float facingHalf = max(0., dot(normal, halfway));
      float range = length(fromStar) / 108.;
      float falloff = 1. / (1. + range * range);
      float patina = smoothstep(.13, .72, sampleData.b);
      float crop = smoothstep(0., .035, mapUV.x) * smoothstep(0., .05, 1. - mapUV.x)
                 * smoothstep(0., .11, mapUV.y) * smoothstep(0., .12, 1. - mapUV.y);
      float coverage = sampleData.a * crop * intensity * falloff;
      vec3 color;
      float response;
      if (metal > .5) {
        float blade = pow(facingHalf, 31.);
        float brushed = pow(facingHalf, 7.) * patina;
        float glint = min(1., blade * 1.30 + brushed * .32);
        color = mix(vec3(.66, .79, .94), vec3(.97, .99, 1.), glint);
        response = min(1., facing * (.15 + .27 * patina) + 1.40 * blade + .70 * brushed);
      } else {
        float wrapped = clamp((dot(incident, normal) + .46) / 1.46, 0., 1.);
        float soft = pow(wrapped, .78);
        color = mix(vec3(1., .49, .28), vec3(1., .86, .67), .13 + .79 * soft);
        response = soft * (.58 + .30 * patina) + .14 * pow(facingHalf, 5.);
      }
      float alpha = min(.92, coverage * response);
      gl_FragColor = vec4(color * alpha, alpha);
    }`);
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return null;
  }

  const corner = gl.getAttribLocation(program, "corner");
  const uniforms = {};
  for (const key of ["stage", "artOffset", "artScale", "horizontalBounds", "pivot", "pose", "relief", "metal", "intensity"]) {
    uniforms[key] = gl.getUniformLocation(program, key);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const atlas = new Image();
  atlas.onload = () => {
    if (disposed || gl.isContextLost()) return;
    try {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ready = true;
      onReady();
    } catch {
      // Local file previews can restrict texture uploads. The painted CSS masks stay active.
    }
  };
  atlas.src = "/media/creation/fingertip-relief.png";

  return {
    get ready() { return ready; },
    draw(layout, poses, skin, steel) {
      if (!ready || !layout || !poses || Math.max(skin, steel) < .002) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uniforms.relief, 0);
      gl.uniform2f(uniforms.stage, layout.width, layout.height);
      gl.uniform2f(uniforms.artOffset, layout.left, layout.top);
      gl.uniform1f(uniforms.artScale, layout.scale);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const bounds = [[480, 768], [966, 1120], [768, 966]];
      for (const [index, matrix] of poses.entries()) {
        const isMetal = index !== 0;
        gl.uniform2f(uniforms.horizontalBounds, ...bounds[index]);
        gl.uniform2f(uniforms.pivot, (isMetal ? .86 : .12) * 1536, (isMetal ? .45 : .46) * 1024);
        gl.uniformMatrix4fv(uniforms.pose, false, matrix.toFloat32Array());
        gl.uniform1f(uniforms.metal, isMetal ? 1 : 0);
        gl.uniform1f(uniforms.intensity, isMetal ? steel : skin);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
    },
    dispose,
  };
}

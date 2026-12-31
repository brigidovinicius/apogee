// 14 rows behind the hands and 10 more fading into the signature.
// The hands supply the clock, including their pause, resize and reduced motion.
const rows = 24;
const horizon = 14;
const settle = 1630;
function smooth(t: number) {
  const p = Math.max(0, Math.min(1, t));
  return p * p * (3 - 2 * p);
}

function noise(x: number, y: number, seed: number) {
  const value = Math.sin(47.8 * x + 23.3 * y + 3.71 * seed) * 4939.17;
  return value - Math.floor(value);
}

function cells(width: number, height: number, columns: number, rgba: Uint8ClampedArray) {
  return Array.from({ length: rows * columns }, (_, index) => {
    const i = index % columns, j = Math.floor(index / columns);
    const x = Math.round(width * i / columns), y = Math.round(height * j / rows);
    const w = Math.round(width * (i + 1) / columns) - x;
    const h = Math.round(height * (j + 1) / rows) - y;
    const alpha = rgba[4 * (Math.floor(y + h / 2) * width + Math.floor(x + w / 2)) + 3];
    const u = (Math.min(i, columns - 1 - i) + .36) / (columns * .5);
    const v = (horizon - 1 - j + .22) / horizon;
    const grain = noise(i, j, 5);
    const group = noise(Math.floor(i / 2), Math.floor(j / 2), 1);
    const radius = Math.sqrt(u * u * 1.18 + v * v * .95);
    const delay = 80 + Math.min(804, 690 * radius + group * 85 + grain * 62 + (i > columns * .5 ? 0 : 28));
    const echo = 975 + Math.hypot(1 - u, (j / horizon - .42) * .62) * 370 + grain * 40;
    return { x, y, w, h, delay, echo, grain, light: alpha > 190 ? 1 - smooth((j - 12.5) / 3.9) : 0 };
  });
}

export function pixelField(canvas: HTMLCanvasElement, refresh: () => void, signal: AbortSignal) {
  const ctx = canvas.getContext("2d");
  const sheet = document.createElement("canvas");
  const raster = sheet.getContext("2d", { willReadFrequently: true });
  if (!ctx || !raster) return;
  let points: ReturnType<typeof cells> = [];
  let key = "", last = -1;
  let pending = 0;

  function resize(bounds: DOMRect) {
    const columns = bounds.width <= 760 ? 13 : 45;
    const dpr = Math.min(devicePixelRatio, 2, 2560 / bounds.width);
    const width = Math.round(bounds.width * dpr);
    const height = Math.round(rows * Math.min(width / columns, bounds.height * dpr / horizon));
    if (!width || !height || !ctx || !raster) return;
    canvas.style.top = bounds.height - Math.round(height * horizon / rows) / dpr + "px";
    canvas.style.height = height / dpr + "px";
    const next = [width, height, columns].join("/");
    if (key === next) return;
    key = next;
    const request = ++pending;
    const image = new Image();
    image.src = "/design-system/estudo/" + (columns === 13 ? "mobile" : "land") + ".svg";
    image.decode().then(() => {
      if (signal.aborted || request !== pending) return;
      sheet.width = width;
      sheet.height = height;
      raster.drawImage(image, 0, 0, width, height);
      points = cells(width, height, columns, raster.getImageData(0, 0, width, height).data);
      canvas.width = width;
      canvas.height = height;
      last = -1;
      refresh();
    }).catch(() => { /* The solid band remains visible if the artwork is unavailable. */ });
  }

  function paint(elapsed: number) {
    const time = Math.min(settle, elapsed);
    if (!ctx || time === last || !points.length) return;
    last = time;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    if (time > 998) ctx.drawImage(sheet, 0, 0);
    if (time >= settle) return;
    for (const { x, y, w, h, delay, echo, grain, light } of points) {
      const age = time - delay;
      if (age < 0) continue;
      const entry = smooth(age / 110);
      if (time <= 998) {
        ctx.globalAlpha = entry;
        ctx.drawImage(sheet, x, y, w, h, x, y, w, h);
      }
      if (!light) continue;
      const pulse = smooth((time - echo) / 75) * (1 - smooth((time - echo - 75) / 145));
      ctx.globalAlpha = light * (.5 * (1 - smooth((age - 44) / 118)) * entry + pulse * (.09 + .105 * grain));
      ctx.fillStyle = "#bbd6ff";
      ctx.fillRect(x, y, w, h);
    }
    ctx.globalAlpha = 1;
  }

  return { resize, paint };
}

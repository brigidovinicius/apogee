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
    const alpha = rgba[4 * index + 3];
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
  const raster = sheet.getContext("2d");
  if (!ctx || !raster) return;
  let points: ReturnType<typeof cells> = [];
  let artwork: { image: HTMLImageElement; columns: number } | null = null;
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
      artwork = { image, columns };
      points = [];
      canvas.width = width;
      canvas.height = height;
      last = -1;
      refresh();
    }).catch(() => { /* The solid band remains visible if the artwork is unavailable. */ });
  }

  function paint(elapsed: number) {
    const time = Math.min(settle, elapsed);
    if (!ctx || !raster || !artwork || time === last || last === settle) return;
    const { width, height } = canvas;
    if (time < settle && !points.length) {
      // The SVG is aligned to a 13×24 or 45×24 grid. Read one alpha per
      // cell, never the entire high-DPI bitmap, and only for the entrance.
      const { image, columns } = artwork;
      sheet.width = columns;
      sheet.height = rows;
      raster.drawImage(image, 0, 0, columns, rows);
      try {
        points = cells(width, height, columns, raster.getImageData(0, 0, columns, rows).data);
      } catch {
        // Some browsers restrict pixel reads. Keep the static artwork.
        paint(settle);
        return;
      }
      sheet.width = width;
      sheet.height = height;
      raster.drawImage(image, 0, 0, width, height);
    }
    last = time;
    ctx.clearRect(0, 0, width, height);
    if (time >= settle) {
      ctx.drawImage(points.length ? sheet : artwork.image, 0, 0, width, height);
      // The visible canvas now owns the final frame.
      points = [];
      sheet.width = 0;
      return;
    }
    if (time > 998) ctx.drawImage(sheet, 0, 0);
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

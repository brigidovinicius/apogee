// Run manually when replacing a public photo. Keep encoding out of the request path.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const folder = new URL("../public/media/community/", import.meta.url);
const output = new URL("optimized/", folder);
const manifest = new URL("../components/community/photo-sizes.json", import.meta.url);
const slides = [
  "out-of-office-oculos.webp", "workshop-apresentacao.webp", "out-of-office-baia.webp",
  "workshop-notebook.avif", "out-of-office-brinde.webp", "workshop-palestrante.avif",
  "out-of-office-conversa.webp", "workshop-participantes.webp", "out-of-office-dupla.webp",
  "workshop-plateia.avif", "workshop-palco.avif", "out-of-office-grupo.avif",
];
const strip = ["out-of-office-palestra.webp", "workshop-pratica.webp", "out-of-office-mesa.webp"];
const photos = {};

sharp.concurrency(1);
await mkdir(output, { recursive: true });
for (const file of [...slides, "workshop-colaboracao.webp", ...strip]) {
  const source = await readFile(new URL(file, folder));
  const { width, height } = await sharp(source).metadata();
  const sizes = strip.includes(file) ? [240, 480, 720] : [512, 768, 1080];
  const widths = sizes.filter(size => size < width);
  if (slides.includes(file)) widths.unshift(160);

  const variants = {};
  for (const size of widths) {
    const bytes = await sharp(source).resize(size).avif({ quality: size === 160 ? 43 : 55 }).toBuffer();
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
    const name = `${file.split(".")[0]}-${size}-${hash}.avif`;
    await writeFile(new URL(name, output), bytes);
    variants[size] = name;
  }
  photos[`/media/community/${file}`] = { width, height, variants };
}
await writeFile(manifest, JSON.stringify(photos, null, 2) + "\n");

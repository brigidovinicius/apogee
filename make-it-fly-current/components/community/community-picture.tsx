import type { ComponentProps } from "react";
import photos from "./photo-sizes.json";

const folder = "/media/community/optimized/";
type Photo = keyof typeof photos;

export function thumbnail(src: Photo) {
  const { variants } = photos[src];
  if (!("160" in variants)) throw new Error(`Missing carousel thumbnail for ${src}`);
  return folder + variants[160];
}

type PictureProps = Pick<ComponentProps<"img">, "className" | "style" | "fetchPriority" | "loading"> & {
  src: Photo;
  alt: string;
  sizes: string;
  preview?: string;
};

export function CommunityPicture({ src, alt, sizes, preview, loading = "lazy", ...props }: PictureProps) {
  const { width, height, variants } = photos[src];
  const candidates = Object.entries(variants).map(([size, file]) => `${folder}${file} ${size}w`);
  candidates.push(`${src} ${width}w`);
  return (
    <picture>
      {/* Native scrolling still has full-size photos when scripting is disabled. */}
      {preview && <source media="(scripting: enabled)" srcSet={preview} />}
      <img src={src} srcSet={candidates.join(", ")} sizes={sizes} alt={alt} width={width} height={height}
        loading={loading} decoding="async" draggable={false} {...props} />
    </picture>
  );
}

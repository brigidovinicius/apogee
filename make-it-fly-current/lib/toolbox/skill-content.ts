import "server-only";
import { createHash } from "node:crypto";

// The member store owns the catalogue. Match the exact URL, never a title or
// hostname alone. Only add a revision after reviewing that folder's contents.
const revisions: Record<string, [string, string, ("context" | "goal")?]> = {
  "0d1f066a59b57b660a75c0c3d768a5dfe473dd5ac0f3d08ae1b11841adb0a289": ["9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef", "pm-product-discovery/skills"],
  "0dcba8346d69dc45269440edfd5b8bd5bbdeb4df528dfaf07fac03f1efb86dd6": ["688f28b1fffc493a91d0d92f4a41ec1a8a853194", "skills/productivity"],
  "3e36b7f91a488a010c27c0459f49719b2e7d71f03f206a2c899cb0e2f13a105c": ["9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef", "pm-product-strategy/skills"],
  "42ae2d3aef2e3d6db7eb18ee360d3062ecbc32fb08f856d7c70578d44d974640": ["49f948faa9258a0c61caceaf225e179651397431", "skills/.curated", "goal"],
  "9671f49cb8589d07a527c65c64d21d6c5e72964af197c960c34e7b71ae77a5f5": ["cda82fc853026cda5cfac488ea6d931cf5c89859", "marketing/skills", "context"],
  "983c26b8f0cdf31fd9782e493ef88b774ce75d36198c7e18b21268f6faff32d0": ["52e78c716af775e50b80f72025413872aa0b09b5", "skills"],
  "a467cf0652e147f2c68d32d1686d192ea0635dcc85fe76423198cfda33745b48": ["719bc4d770751e89b8937629f83a2f87bcdef070", "skills"],
  "b1342acf3458e9dc7a7b8e98b27add3c1235e30cf37f06e1195659d524d56a46": ["719bc4d770751e89b8937629f83a2f87bcdef070", "skills"],
  "bcd82595bca0a911bfc402b72df75ac281352c1881fb9208a3969d802df2cae8": ["9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef", "pm-product-discovery/skills"],
  "c386a4b5fae7aa36b97071ae835d4e01d91e25d01450150eb92e5b450cec79e9": ["18e8440f8e9eebe072fe1617bf19af957e942a97", "skills"],
  "c697fefc9f1e3a982a046ebab2b9665d3d2d74556d22a3e22608738f3db6498e": ["cda82fc853026cda5cfac488ea6d931cf5c89859", "data/skills"],
  "c8ddabb1cc4e30f8cbf03563718fd135d40b958c358162d1d3698e7d29611919": ["cda82fc853026cda5cfac488ea6d931cf5c89859", "operations/skills"],
};

export function reviewedSkill(url: string) {
  const match = revisions[createHash("sha256").update(url).digest("hex")];
  if (!match) return null;
  const [revision, folder, mode] = match;
  const [, owner, repo, slug] = new URL(url).pathname.split("/");
  return { slug, mode, source: `https://github.com/${owner}/${repo}/tree/${revision}/${folder}/${slug}` };
}

export function skillContent(description?: string | null) {
  if (!description) return { example: "", prompt: null };
  const [example, quoted, ...extra] = description.split("Prompt sugerido — ");
  const prompt = quoted?.trim().match(/^“([^“”]+)”$/u)?.[1].trim();
  if (!prompt || extra.length) return { example: description, prompt: null };
  return { example: example.trim(), prompt };
}

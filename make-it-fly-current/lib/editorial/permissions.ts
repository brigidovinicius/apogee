export const editorialAreas = ["radar", "blog"] as const;
export type EditorialArea = (typeof editorialAreas)[number];
export type EditorialRole = `${EditorialArea}_${"editor" | "publisher"}`;
export type EditorialCapability = `${EditorialArea}.${"read" | "create" | "edit" | "publish"}`;

export const editorialLabels: Record<EditorialArea, string> = { radar: "Radar", blog: "Blog" };
export function editorialRole(area: EditorialArea, access: "edit" | "publish"): EditorialRole {
  return `${area}_${access === "publish" ? "publisher" : "editor"}`;
}

export function editorialArea(value: unknown): EditorialArea | null {
  return value === "radar" || value === "blog" ? value : null;
}

export function hasEditorialCapability(access: {
  admin: boolean;
  roles: readonly EditorialRole[];
}, capability: EditorialCapability): boolean {
  const area = editorialArea(capability.split(".")[0]);
  if (!area) return false;
  const editor = access.admin || access.roles.includes(editorialRole(area, "edit"));
  const publisher = access.admin || access.roles.includes(editorialRole(area, "publish"));
  if (capability === `${area}.read`) return editor || publisher;
  if (capability === `${area}.publish`) return publisher;
  return (capability === `${area}.edit` || capability === `${area}.create`) && editor;
}

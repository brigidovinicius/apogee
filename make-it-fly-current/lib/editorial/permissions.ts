export const editorialAreas = ["radar", "blog"] as const;
export type EditorialArea = (typeof editorialAreas)[number];
export type EditorialRole = `${EditorialArea}_editor`;
export type EditorialCapability = `${EditorialArea}.${"read" | "create" | "edit"}`;

export const editorialLabels: Record<EditorialArea, string> = { radar: "Radar", blog: "Blog" };
export const editorialRoles: Record<EditorialArea, EditorialRole> = {
  radar: "radar_editor",
  blog: "blog_editor",
};

export function editorialArea(value: unknown): EditorialArea | null {
  return value === "radar" || value === "blog" ? value : null;
}

export function hasEditorialCapability(access: {
  admin: boolean;
  roles: readonly EditorialRole[];
}, capability: EditorialCapability): boolean {
  const area = editorialArea(capability.split(".")[0]);
  if (!area || !["read", "create", "edit"].some((action) => capability === `${area}.${action}`)) return false;
  return access.admin || access.roles.includes(editorialRoles[area]);
}

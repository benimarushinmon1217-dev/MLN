export const CMS_ROLES = ["super_admin", "administrator", "moderator", "content_editor"] as const;
export type CmsRole = (typeof CMS_ROLES)[number];

export type CmsAction =
  | "content:read"
  | "content:create"
  | "content:edit"
  | "content:submit"
  | "content:approve"
  | "content:publish"
  | "content:archive"
  | "content:delete"
  | "media:manage"
  | "inquiries:read"
  | "inquiries:retry"
  | "roles:manage"
  | "system:configure";

const permissions: Record<CmsRole, readonly CmsAction[]> = {
  super_admin: ["content:read", "content:create", "content:edit", "content:submit", "content:approve", "content:publish", "content:archive", "content:delete", "media:manage", "inquiries:read", "inquiries:retry", "roles:manage", "system:configure"],
  administrator: ["content:read", "content:create", "content:edit", "content:submit", "content:approve", "content:publish", "content:archive", "content:delete", "media:manage"],
  moderator: ["content:read", "content:create", "content:edit", "content:submit", "content:approve", "content:publish", "content:archive", "media:manage"],
  content_editor: ["content:read", "content:create", "content:edit", "content:submit", "media:manage"],
};

export function isCmsRole(role: unknown): role is CmsRole {
  return typeof role === "string" && CMS_ROLES.includes(role as CmsRole);
}

export function can(role: CmsRole | null | undefined, action: CmsAction): boolean {
  return Boolean(role && isCmsRole(role) && permissions[role].includes(action));
}

export function roleLabel(role: CmsRole): string {
  return ({ super_admin: "Super Administrator", administrator: "Administrator", moderator: "Moderator", content_editor: "Content Editor" })[role];
}

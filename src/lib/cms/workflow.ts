import { can, type CmsAction, type CmsRole } from "./permissions";

export type ContentStatus = "draft" | "in_review" | "published" | "archived";
export type WorkflowAction = "save_draft" | "submit" | "return_to_draft" | "publish" | "schedule_unpublish" | "archive";

export function canEditContentItem(
  role: CmsRole,
  userId: string,
  ownerId: string | null,
  status: ContentStatus,
): boolean {
  if (role !== "content_editor") return true;
  return ownerId === userId && (status === "draft" || status === "in_review");
}

const transitions: Record<ContentStatus, Partial<Record<WorkflowAction, { next: ContentStatus; permission: CmsAction }>>> = {
  draft: { save_draft: { next: "draft", permission: "content:edit" }, submit: { next: "in_review", permission: "content:submit" } },
  in_review: {
    save_draft: { next: "draft", permission: "content:edit" },
    return_to_draft: { next: "draft", permission: "content:approve" },
    publish: { next: "published", permission: "content:publish" },
  },
  published: {
    archive: { next: "archived", permission: "content:archive" },
    schedule_unpublish: { next: "published", permission: "content:publish" },
  },
  archived: { save_draft: { next: "draft", permission: "content:edit" } },
};

export function transitionContent(
  status: ContentStatus,
  action: WorkflowAction,
  role: CmsRole | null | undefined,
): ContentStatus {
  const transition = transitions[status]?.[action];
  if (!transition || !can(role, transition.permission)) {
    throw new Error("This role cannot perform that content workflow action.");
  }
  return transition.next;
}

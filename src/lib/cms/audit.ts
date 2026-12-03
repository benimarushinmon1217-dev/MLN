export type CmsAuditAction = "create" | "edit" | "submit" | "return" | "publish" | "archive" | "role_change" | "configuration_change" | "media_upload";

export type CmsAuditEvent = {
  actorId: string;
  action: CmsAuditAction;
  targetType: "bulletin" | "product" | "service" | "company_page" | "media" | "role" | "system";
  targetId: string;
  occurredAt: string;
};

export function createCmsAuditEvent(input: unknown): CmsAuditEvent {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Audit event must be an object.");
  const event = input as Partial<CmsAuditEvent>;
  const actions: CmsAuditAction[] = ["create", "edit", "submit", "return", "publish", "archive", "role_change", "configuration_change", "media_upload"];
  const targets: CmsAuditEvent["targetType"][] = ["bulletin", "product", "service", "company_page", "media", "role", "system"];
  if (typeof event.actorId !== "string" || !event.actorId.trim() || event.actorId.length > 200) throw new Error("Audit actor is required.");
  if (typeof event.targetId !== "string" || !event.targetId.trim() || event.targetId.length > 200) throw new Error("Audit target is required.");
  if (!actions.includes(event.action as CmsAuditAction)) throw new Error("Audit action is invalid.");
  if (!targets.includes(event.targetType as CmsAuditEvent["targetType"])) throw new Error("Audit target type is invalid.");
  if (typeof event.occurredAt !== "string" || !Number.isFinite(Date.parse(event.occurredAt))) throw new Error("Audit timestamp must be a valid date.");
  return {
    actorId: event.actorId,
    action: event.action as CmsAuditAction,
    targetType: event.targetType as CmsAuditEvent["targetType"],
    targetId: event.targetId,
    occurredAt: event.occurredAt,
  };
}

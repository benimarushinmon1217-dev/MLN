type VisibilityRow = {
  status: string;
  publish_at: string | null;
  unpublish_at: string | null;
};

export function isPublicCmsContent(row: VisibilityRow, now: number): boolean {
  return row.status === "published"
    && (row.publish_at === null || Date.parse(row.publish_at) <= now)
    && (row.unpublish_at === null || Date.parse(row.unpublish_at) > now);
}

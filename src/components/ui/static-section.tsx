import type { ComponentPropsWithoutRef } from "react";

type StaticSectionProps = ComponentPropsWithoutRef<"section"> & {
  compact?: boolean;
};

export function StaticSection({ className = "", compact = false, ...props }: StaticSectionProps) {
  const spacingClass = compact ? "section section--compact" : "section";
  return <section className={`${spacingClass} ${className}`.trim()} {...props} />;
}

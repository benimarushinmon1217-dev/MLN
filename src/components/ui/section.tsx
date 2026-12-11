import type { ComponentPropsWithoutRef } from "react";

type SectionProps = ComponentPropsWithoutRef<"section"> & {
  compact?: boolean;
};

export function Section({ className = "", compact = false, ...props }: SectionProps) {
  const spacingClass = compact ? "section section--compact" : "section";
  return (
    <section
      className={`${spacingClass} ${className}`.trim()}
      {...props}
    />
  );
}

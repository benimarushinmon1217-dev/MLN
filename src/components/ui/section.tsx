import type { ComponentPropsWithoutRef } from "react";
import * as motion from "motion/react-client";

type SectionProps = ComponentPropsWithoutRef<typeof motion.section> & {
  compact?: boolean;
};

export function Section({ className = "", compact = false, ...props }: SectionProps) {
  const spacingClass = compact ? "section section--compact" : "section";
  return (
    <motion.section
      className={`${spacingClass} ${className}`.trim()}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      {...props}
    />
  );
}

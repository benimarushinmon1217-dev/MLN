import type { ComponentPropsWithoutRef } from "react";
import { KineticGeometry, type KineticGeometryProps } from "@/components/ui/kinetic-geometry";

type SectionProps = ComponentPropsWithoutRef<"section"> & {
  compact?: boolean;
  kinetic?: KineticGeometryProps;
};

export function Section({ className = "", compact = false, kinetic, children, ...props }: SectionProps) {
  const spacingClass = compact ? "section section--compact" : "section";
  const kineticClass = kinetic ? "apex-kinetic-section" : "";

  return (
    <section className={(spacingClass + " " + kineticClass + " " + className).trim()} {...props}>
      {kinetic ? <KineticGeometry {...kinetic} /> : null}
      {children}
    </section>
  );
}
import type { ComponentPropsWithoutRef } from "react";
import { KineticGeometry, type KineticGeometryProps } from "@/components/ui/kinetic-geometry";

type StaticSectionProps = ComponentPropsWithoutRef<"section"> & {
  compact?: boolean;
  kinetic?: KineticGeometryProps;
};

export function StaticSection({ className = "", compact = false, kinetic, children, ...props }: StaticSectionProps) {
  const spacingClass = compact ? "section section--compact" : "section";
  const kineticClass = kinetic ? "apex-kinetic-section" : "";

  return (
    <section className={(spacingClass + " " + kineticClass + " " + className).trim()} {...props}>
      {kinetic ? <KineticGeometry {...kinetic} /> : null}
      {children}
    </section>
  );
}
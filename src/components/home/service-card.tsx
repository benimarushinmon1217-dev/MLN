import Image from "next/image";
import type { Service } from "@/types/content";

const serviceVisuals: Record<string, { alt: string; src: string }> = {
  "01": {
    alt: "An electrical consultant and facility manager reviewing a tablet beside a closed cabinet",
    src: "/images/service-power-guidance.webp",
  },
  "02": {
    alt: "Facilities engineers reviewing an electrical installation and tablet",
    src: "/images/service-load-evaluation.webp",
  },
  "03": {
    alt: "Two electricians coordinating work beside a closed electrical cabinet",
    src: "/images/service-install-support.webp",
  },
  "04": {
    alt: "A technical presenter sharing a simple power-system diagram with a small group",
    src: "/images/service-customer-education.webp",
  },
};

type ServiceCardProps = {
  service: Service;
};

export function ServiceCard({ service }: ServiceCardProps) {
  const visual = serviceVisuals[service.iconLabel];

  return (
    <article className="card">
      {visual ? (
        <div style={{ position: "relative", width: "calc(100% + clamp(3rem, 5vw, 4.5rem))", height: "12rem", flex: "0 0 auto", overflow: "hidden", margin: "calc(clamp(1.5rem, 2.5vw, 2.25rem) * -1)", marginBottom: "1.5rem" }}>
          <Image alt={visual.alt} src={visual.src} width="1200" height="800" loading="lazy" style={{ display: "block", width: "100%", maxWidth: "none", height: "100%", objectFit: "cover" }} />
        </div>
      ) : null}
      <span aria-hidden="true" style={{ display: "grid", width: "3rem", height: "3rem", placeItems: "center", marginBottom: "1.5rem", border: "1px solid var(--color-silver-700)", borderRadius: "var(--radius-md)", background: "var(--color-ink-light)", color: "var(--color-electric)", fontSize: "var(--text-base)", fontWeight: 700 }}>{service.iconLabel}</span>
      {service.isSample ? <p className="eyebrow" style={{ color: "var(--color-gold)" }}>Sample content</p> : null}
      <h3 style={{ margin: "0.5rem 0 0.75rem", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.25rem, 1.8vw, 1.5rem)", lineHeight: 1.3 }}>{service.name}</h3>
      <p style={{ color: "var(--color-silver-400)", fontSize: "var(--text-base)", lineHeight: 1.7 }}>{service.shortDescription}</p>
    </article>
  );
}
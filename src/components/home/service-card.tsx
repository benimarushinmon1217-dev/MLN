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
    <article className="service-card">
      {visual ? (
        <div className="service-card__image-wrapper">
          <Image alt={visual.alt} src={visual.src} width="1200" height="800" loading="lazy" className="service-card__image" />
        </div>
      ) : null}
      <div className="service-card__content">
        <span aria-hidden="true" className="service-card__number">{service.iconLabel}</span>
        {service.isSample ? <p className="service-card__badge">Sample content</p> : null}
        <h3 className="service-card__title">{service.name}</h3>
        <p className="service-card__description">{service.shortDescription}</p>
      </div>
    </article>
  );
}
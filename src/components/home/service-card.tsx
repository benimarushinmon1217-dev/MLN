import Image from "next/image";
import type { Service } from "@/types/content";
import { toTitleCase } from "@/lib/typography";

type ServiceCardProps = {
  service: Service;
};

export function ServiceCard({ service }: ServiceCardProps) {
  const visual = service.image;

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
        <h3 className="service-card__title">{toTitleCase(service.name)}</h3>
        <p className="service-card__description">{service.shortDescription}</p>
        {service.priceLabel ? <p className="service-card__price">{service.priceLabel}</p> : null}
      </div>
    </article>
  );
}

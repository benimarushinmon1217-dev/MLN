import type { Service } from "@/types/content";

type ServiceCardProps = {
  service: Service;
};

export function ServiceCard({ service }: ServiceCardProps) {
  return (
    <article className="surface-card service-card">
      <span aria-hidden="true" className="service-card__marker">
        {service.iconLabel}
      </span>
      <p className="content-label">Sample content</p>
      <h3>{service.name}</h3>
      <p className="service-card__description">{service.shortDescription}</p>
    </article>
  );
}

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { ServiceCard } from "./service-card";

export async function ServicesSection() {
  const contentSource = getPublicContentSource();
  const [homepage, services] = await Promise.all([
    contentSource.getHomepage(),
    contentSource.getServices(),
  ]);
  const sectionContent = homepage.services;

  return (
    <StaticSection className="services-section" id="services">
      <Container>
        <div className="services-section__heading">
          <SectionHeading
            description={sectionContent.description}
            eyebrow={sectionContent.eyebrow}
            title={sectionContent.title}
          />
        </div>
        <div className="services-grid" id="service-list">
          {services.map((service) => (
            <ServiceCard key={service.iconLabel} service={service} />
          ))}
        </div>
        <div className="services-section__footer">
          <ButtonLink href={sectionContent.viewAll.href} variant="secondary">
            {sectionContent.viewAll.label}
          </ButtonLink>
        </div>
      </Container>
    </StaticSection>
  );
}

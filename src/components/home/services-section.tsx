import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { selectFeatured } from "@/lib/atlas-content";
import { ServiceCard } from "./service-card";
import { Reveal } from "@/components/ui/reveal";

export function ServicesSection() {
  const contentSource = getPublicContentSource();
  const homepage = contentSource.getHomepage();
  const available = contentSource.getServices();
  const services = selectFeatured(available, homepage.featuredServiceIds, available);
  const sectionContent = homepage.services;

  return (
    <StaticSection id="services" className="home-services-section" kinetic={{ variant: "circuit", intensity: "medium", density: "balanced", placement: "left" }}>
      <Container>
        <Reveal direction="up">
          <SectionHeading
            description={sectionContent.description}
            eyebrow={sectionContent.eyebrow}
            title={sectionContent.title}
          />
        </Reveal>
        <Reveal stagger direction="up">
          <div className="showroom-home-services">
            {services.map((service) => (
              <ServiceCard key={service.iconLabel} service={service} />
            ))}
          </div>
        </Reveal>
        <Reveal direction="up">
          <div className="home-section-action">
            <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">
              {sectionContent.viewAll.label}
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}

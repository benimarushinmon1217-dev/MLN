import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { ServiceCard } from "./service-card";
import { Reveal } from "@/components/ui/reveal";

export function ServicesSection() {
  const contentSource = getPublicContentSource();
  const homepage = contentSource.getHomepage();
  const services = contentSource.getServices();
  const sectionContent = homepage.services;

  return (
    <StaticSection id="services" style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)" }}>
      <Container>
        <Reveal direction="up">
          <SectionHeading
            description={sectionContent.description}
            eyebrow={sectionContent.eyebrow}
            title={sectionContent.title}
          />
        </Reveal>
        <Reveal stagger direction="up">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: "clamp(1rem, 2vw, 1.5rem)", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
            {services.map((service) => (
              <ServiceCard key={service.iconLabel} service={service} />
            ))}
          </div>
        </Reveal>
        <Reveal direction="up">
          <div style={{ display: "flex", justifyContent: "center", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
            <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">{sectionContent.viewAll.label}</ButtonLink>
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}
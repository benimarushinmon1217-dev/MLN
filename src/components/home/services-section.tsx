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
    <StaticSection id="services" style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)" }}>
      <Container>
        <SectionHeading
          description={sectionContent.description}
          eyebrow={sectionContent.eyebrow}
          title={sectionContent.title}
        />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "clamp(1rem, 2vw, 1.5rem)", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
          {services.map((service) => (
            <ServiceCard key={service.iconLabel} service={service} />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
          <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">{sectionContent.viewAll.label}</ButtonLink>
        </div>
      </Container>
    </StaticSection>
  );
}
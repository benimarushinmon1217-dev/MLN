import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { toTitleCase } from "@/lib/typography";
import { serviceAnchor } from "@/lib/showroom-search";

export function ServicesPageContent() {
  const contentSource = getPublicContentSource();
  const content = contentSource.getServicesPage();
  const services = contentSource.getServices();
  const processSteps = content.process ?? [];

  return (
    <>
      <section className="page-hero apex-kinetic-section">
        <KineticGeometry variant="circuit" intensity="medium" density="balanced" placement="left" />
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{toTitleCase(content.hero.title)}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section services-page-section" kinetic={{ variant: "circuit", intensity: "medium", density: "balanced", placement: "right" }} style={{ background: "var(--apex-visual-canvas)" }}>
        <Container>
          {processSteps.length ? <Reveal direction="up">
            <div className="services-section-heading">
              <p className="section-heading__eyebrow">Our Process</p>
              <h2 className="section-heading__title">How We Deliver Results</h2>
              <p className="section-heading__description">A structured approach from initial assessment through ongoing support ensures your power management solution performs as intended.</p>
            </div>
          </Reveal> : null}

          {processSteps.length ? <Reveal direction="up" delay={50}>
            <Reveal stagger direction="left">
              <div className="showroom-process-list">
                {processSteps.map((step, index) => (
                  <article key={index} className="showroom-process-step">
                    <span className="showroom-process-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <div className="showroom-process-step__content">
                      <h3>{toTitleCase(step.title)}</h3>
                      <p>{step.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            </Reveal>
          </Reveal> : null}

          <Reveal direction="up" delay={100}>
            <div style={{ marginTop: "var(--space-3xl)" }}>
              <div className="services-section-heading">
                <p className="section-heading__eyebrow">Service Offerings</p>
                <h2 className="section-heading__title">Explore Service Options</h2>
                <p className="section-heading__description">Review the service details below and contact MLN with your questions.</p>
              </div>

              <Reveal stagger direction="up">
                <div className="services-offering-list">
                  {services.map((service) => (
                    <article key={service.iconLabel} id={serviceAnchor(service)} className="services-offering-row">
                      <span aria-hidden="true" className="services-offering-row__number">{service.iconLabel}</span>
                      <div className="services-offering-row__content">
                        {service.isSample ? <p className="services-offering-row__sample">Sample content</p> : null}
                        <h3>{toTitleCase(service.name)}</h3>
                        {service.category ? <p className="services-offering-row__category">{service.category}</p> : null}
                        <p className="services-offering-row__description">{service.shortDescription}</p>
                        {service.priceLabel ? <p className="services-offering-row__price">{service.priceLabel}</p> : null}
                        {service.process?.length ? <ol>{service.process.map((step, index) => <li key={index}><strong>{step.title}</strong> {step.description}</li>)}</ol> : null}
                      </div>
                    </article>
                  ))}
                </div>
              </Reveal>
            </div>
          </Reveal>
          <aside className="services-pricing-note">{content.notice}</aside>
        </Container>
      </Section>

      <Section className="services-page-cta" kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "center" }} style={{ background: "var(--apex-visual-raised)", borderTop: "1px solid var(--apex-visual-line)" }}>
        <Container size="narrow" style={{ textAlign: "center" }}>
          <p className="section-heading__eyebrow">{content.cta.eyebrow}</p>
          <h2 className="services-page-cta__title">{toTitleCase(content.cta.title)}</h2>
          <p className="services-page-cta__description">{content.cta.description}</p>
          <ButtonLink href={content.cta.action.href} variant="primary" size="large">{toTitleCase(content.cta.action.label)}</ButtonLink>
        </Container>
      </Section>
    </>
  );
}

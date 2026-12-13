import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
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
          <h1 className="page-hero__title">{content.hero.title}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" kinetic={{ variant: "circuit", intensity: "medium", density: "balanced", placement: "right" }} style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          {processSteps.length ? <Reveal direction="up">
            <div style={{ marginBottom: "var(--space-xl)" }}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-gold)" }}>Our Process</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>How We Deliver Results</h2>
              <p style={{ color: "var(--color-silver-400)", maxWidth: "48rem" }}>A structured approach from initial assessment through ongoing support ensures your power management solution performs as intended.</p>
            </div>
          </Reveal> : null}

          {processSteps.length ? <Reveal direction="up" delay={50}>
            <Reveal stagger direction="left">
              <div className="showroom-process-list">
                {processSteps.map((step, index) => (
                  <article key={index} className="showroom-process-step">
                    <span className="showroom-process-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <h3 style={{ margin: "0 0 var(--space-sm)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.25rem, 1.8vw, 1.5rem)" }}>{step.title}</h3>
                    <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{step.description}</p>
                  </article>
                ))}
              </div>
            </Reveal>
          </Reveal> : null}

          <Reveal direction="up" delay={100}>
            <div style={{ marginTop: "var(--space-3xl)" }}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Service Offerings</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>{content.hero.title}</h2>
              <p style={{ color: "var(--color-silver-400)", marginBottom: "var(--space-lg)" }}>{content.hero.description}</p>

              <Reveal stagger direction="up">
                <div className="services-offering-list">
                  {services.map((service) => (
                    <article key={service.iconLabel} id={serviceAnchor(service)} className="services-offering-row">
                      <span aria-hidden="true" className="services-offering-row__number">{service.iconLabel}</span>
                      {service.isSample ? <p style={{ margin: "0 0 var(--space-sm)", color: "var(--color-gold)", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>Sample content</p> : null}
                      <h3 style={{ margin: "0 0 var(--space-sm)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>{service.name}</h3>
                      {service.category ? <p>{service.category}</p> : null}
                      <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{service.shortDescription}</p>
                      {service.priceLabel ? <p className="services-offering-row__price">{service.priceLabel}</p> : null}
                      {service.process?.length ? <ol>{service.process.map((step, index) => <li key={index}><strong>{step.title}</strong> {step.description}</li>)}</ol> : null}
                    </article>
                  ))}
                </div>
              </Reveal>
            </div>
          </Reveal>
          <aside className="services-pricing-note">{content.notice}</aside>
        </Container>
      </Section>

      <Section kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "center" }} style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)", borderTop: "1px solid var(--color-silver-800)" }}>
        <Container size="narrow" style={{ textAlign: "center" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{content.cta.eyebrow}</p>
          <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.08 }}>{content.cta.title}</h2>
          <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7, marginBottom: "var(--space-lg)" }}>{content.cta.description}</p>
          <ButtonLink href={content.cta.action.href} variant="primary" size="large">{content.cta.action.label}</ButtonLink>
        </Container>
      </Section>
    </>
  );
}

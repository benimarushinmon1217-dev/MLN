import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

const processSteps = [
  { number: "01", title: "Initial Consultation", description: "We review your electrical loads, equipment usage, and site requirements to understand your power management needs." },
  { number: "02", title: "Load Evaluation", description: "Our team conducts on-site measurements of demand, power factor, and harmonic distortion where applicable." },
  { number: "03", title: "Solution Design", description: "We engineer a capacitor bank or VoltShield configuration matched to your measured demand and system design." },
  { number: "04", title: "Installation & Commissioning", description: "Qualified personnel install, test, and commission the equipment with full documentation and handover." },
  { number: "05", title: "Ongoing Support", description: "After-sales assistance includes product orientation, maintenance guidance, and technical support." },
];

export function ServicesPageContent() {
  const contentSource = getPublicContentSource();
  const content = contentSource.getServicesPage();
  const services = contentSource.getServices();

  return (
    <>
      <section className="page-hero">
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{content.hero.title}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          <Reveal direction="up">
            <div style={{ marginBottom: "var(--space-xl)" }}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-gold)" }}>Our Process</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>How We Deliver Results</h2>
              <p style={{ color: "var(--color-silver-400)", maxWidth: "48rem" }}>A structured approach from initial assessment through ongoing support ensures your power management solution performs as intended.</p>
            </div>
          </Reveal>

          <Reveal direction="up" delay={50}>
            <Reveal stagger direction="left">
              <div style={{ display: "flex", flexDirection: "column", gap: "clamp(1rem, 2vw, 1.5rem)", marginBottom: "var(--space-3xl)" }}>
                {processSteps.map((step) => (
                  <article key={step.number} className="showroom-process-step">
                    <span className="showroom-process-number" aria-hidden="true">{step.number}</span>
                    <h3 style={{ margin: "0 0 var(--space-sm)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.25rem, 1.8vw, 1.5rem)" }}>{step.title}</h3>
                    <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{step.description}</p>
                  </article>
                ))}
              </div>
            </Reveal>
          </Reveal>

          <Reveal direction="up" delay={100}>
            <div style={{ marginTop: "var(--space-3xl)" }}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Service Offerings</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>{content.hero.title}</h2>
              <p style={{ color: "var(--color-silver-400)", marginBottom: "var(--space-lg)" }}>{content.hero.description}</p>

              <Reveal stagger direction="up">
                <div className="showroom-product-grid">
                  {services.map((service) => (
                    <article key={service.iconLabel} style={{ ...{ background: "var(--color-ink-light)", border: "1px solid rgb(130 196 255 / 12%)", borderRadius: "var(--radius-xl)" }, padding: "var(--space-lg)", textAlign: "left" }}>
                      <span aria-hidden="true" style={{ display: "inline-flex", width: "3rem", height: "3rem", placeItems: "center", marginBottom: "1.5rem", border: "1px solid var(--color-silver-700)", borderRadius: "var(--radius-md)", background: "var(--color-ink-light)", color: "var(--color-electric)", fontSize: "var(--text-base)", fontWeight: 700 }}>{service.iconLabel}</span>
                      {service.isSample ? <p style={{ margin: "0 0 var(--space-sm)", color: "var(--color-gold)", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>Sample content</p> : null}
                      <h3 style={{ margin: "0 0 var(--space-sm)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>{service.name}</h3>
                      <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{service.shortDescription}</p>
                    </article>
                  ))}
                </div>
              </Reveal>
            </div>
          </Reveal>
        </Container>
      </Section>

      <Section style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)", borderTop: "1px solid var(--color-silver-800)" }}>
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
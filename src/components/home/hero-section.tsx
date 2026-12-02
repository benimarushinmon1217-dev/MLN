import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";

export async function HeroSection() {
  const { hero } = await getPublicContentSource().getHomepage();

  return (
    <Section className="hero-section" id="home">
      <Container className="hero-section__grid">
        <div className="hero-section__copy">
          <p className="section-heading__eyebrow">{hero.eyebrow}</p>
          <p className="hero-section__tagline">{hero.tagline}</p>
          <h1 className="hero-section__title">{hero.title}</h1>
          <p className="hero-section__description">{hero.description}</p>
          <p className="hero-section__placeholder-note">{hero.placeholderNote}</p>
          <div className="hero-section__actions">
            <ButtonLink href={hero.actions[0].href}>{hero.actions[0].label}</ButtonLink>
            <ButtonLink href={hero.actions[1].href} variant="secondary">
              {hero.actions[1].label}
            </ButtonLink>
          </div>
        </div>
        <div
          aria-label="Placeholder for official MLN company imagery; approval pending"
          className="hero-visual"
          role="img"
        >
          <div className="hero-visual__surface">
            <div aria-hidden="true" className="hero-visual__frame">
              <span className="hero-visual__frame-label">Official company imagery</span>
              <span className="hero-visual__frame-status">Pending approval</span>
            </div>
            <div className="hero-visual__caption">
              <span className="hero-visual__label">Visual asset placeholder</span>
              <span>Only MLN-approved imagery will be added here.</span>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}

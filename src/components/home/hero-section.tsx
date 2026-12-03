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
          <p className="hero-section__audience-note">{hero.note}</p>
          <div className="hero-section__actions">
            <ButtonLink href={hero.actions[0].href}>{hero.actions[0].label}</ButtonLink>
            <ButtonLink href={hero.actions[1].href} variant="secondary">
              {hero.actions[1].label}
            </ButtonLink>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-visual__surface hero-visual__surface--video">
            <video aria-label="Modern Life Network company promotional video" autoPlay controls muted playsInline preload="metadata" poster="/images/office-location.png">
              <source src="/videos/mln-company-promo.mp4" type="video/mp4" />
              Your browser does not support the video element.
            </video>
            <p className="hero-visual__caption">Modern Life Network Incorporated</p>
          </div>
        </div>
      </Container>
    </Section>
  );
}

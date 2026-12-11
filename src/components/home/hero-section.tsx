import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";
import { PromoVideo } from "./promo-video";

export function HeroSection() {
  const { hero } = getPublicContentSource().getHomepage();

  const gridPatternStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    zIndex: 0,
    pointerEvents: "none",
    background: "repeating-linear-gradient(0deg, transparent 0 80px, rgb(104 199 255 / 0.025) 80px), repeating-linear-gradient(90deg, transparent 0 80px, rgb(104 199 255 / 0.025) 80px)",
    maskImage: "linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent)",
  };

  const glowStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    zIndex: 0,
    pointerEvents: "none",
    background: "radial-gradient(ellipse at 50% 0%, rgb(104 199 255 / 10%), transparent 60%)",
  };

  return (
    <StaticSection id="home" className="hero-section" style={{ position: "relative", isolation: "isolate", overflow: "hidden" }}>
      <div style={glowStyle} aria-hidden="true" />
      <div style={gridPatternStyle} aria-hidden="true" />
      <Container className="hero-section__grid">
        <div className="hero-section__copy">
          <p className="section-heading__eyebrow hero-section__eyebrow" style={{ color: "var(--color-electric)" }}>{hero.eyebrow}</p>
          <p className="hero-section__tagline">{hero.tagline}</p>
          <h1 className="hero-section__title">{hero.title}</h1>
          <p className="hero-section__description">{hero.description}</p>
          <p className="hero-section__note">
            <span className="hero-section__note-dot" aria-hidden="true" />
            {hero.note}
          </p>
          <div className="hero-section__actions">
            <ButtonLink href={hero.actions[0].href} size="large">{hero.actions[0].label}</ButtonLink>
            <ButtonLink href={hero.actions[1].href} variant="secondary" size="large">{hero.actions[1].label}</ButtonLink>
          </div>
        </div>
        <div className="hero-section__visual">
          <div className="hero-section__video-wrapper">
            <PromoVideo />
          </div>
        </div>
      </Container>
      <Container className="hero-section__signature">
        <span>Electrical power management · Philippines</span>
        <a href="#audiences">Continue exploring <span aria-hidden="true">↓</span></a>
      </Container>
    </StaticSection>
  );
}

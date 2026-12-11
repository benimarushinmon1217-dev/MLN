import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

export function FinalCtaSection() {
  const { finalCta } = getPublicContentSource().getHomepage();

  const backgroundStyle: React.CSSProperties = {
    background: "linear-gradient(145deg, var(--color-ink-light) 0%, var(--color-ink) 100%)",
    borderTop: "1px solid var(--color-silver-800)",
    position: "relative",
    overflow: "hidden",
  };

  const glowStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    zIndex: 0,
    pointerEvents: "none",
    background: "radial-gradient(ellipse at 50% 0%, rgb(104 199 255 / 8%), transparent 50%)",
  };

  const innerStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "clamp(2rem, 4vw, 3rem)",
    position: "relative",
    zIndex: 1,
  };

  const copyStyle: React.CSSProperties = {
    maxWidth: "44rem",
  };

  const titleStyle: React.CSSProperties = {
    margin: "var(--space-sm) 0 var(--space-md)",
    color: "var(--color-white)",
    fontFamily: "var(--font-display)",
    fontSize: "clamp(2rem, 3.5vw, 3.5rem)",
    letterSpacing: "-0.045em",
    lineHeight: 1.08,
  };

  const descriptionStyle: React.CSSProperties = {
    color: "var(--color-silver-300)",
    lineHeight: 1.8,
  };

  const actionsStyle: React.CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.75rem",
  };

  return (
    <StaticSection style={backgroundStyle}>
      <div style={glowStyle} aria-hidden="true" />
      <Container style={innerStyle}>
        <Reveal direction="left">
          <div style={copyStyle}>
            <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{finalCta.eyebrow}</p>
            <h2 style={titleStyle}>{finalCta.title}</h2>
            <p style={descriptionStyle}>{finalCta.description}</p>
          </div>
        </Reveal>
        <Reveal direction="right">
          <div style={actionsStyle}>
            <ButtonLink href={finalCta.actions[0].href} variant="primary" size="large">{finalCta.actions[0].label}</ButtonLink>
            <ButtonLink href={finalCta.actions[1].href} variant="secondary" size="large">{finalCta.actions[1].label}</ButtonLink>
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}
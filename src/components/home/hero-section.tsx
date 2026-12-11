import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";
import { PromoVideo } from "./promo-video";

export async function HeroSection() {
  const { hero } = await getPublicContentSource().getHomepage();

  const copyStyle: React.CSSProperties = {
    position: "relative",
    zIndex: 1,
    maxWidth: "46rem",
    paddingBlock: "1.5rem",
  };

  const taglineStyle: React.CSSProperties = {
    color: "var(--color-electric)",
    fontSize: "var(--text-lg)",
    fontWeight: 700,
    letterSpacing: "0.02em",
    margin: "0.5rem 0 1.5rem",
  };

  const titleStyle: React.CSSProperties = {
    maxWidth: "14ch",
    margin: 0,
    color: "var(--color-white)",
    fontFamily: "var(--font-display)",
    fontSize: "clamp(3.5rem, 6vw, 6rem)",
    fontWeight: 800,
    letterSpacing: "-0.06em",
    lineHeight: 1.02,
  };

  const descriptionStyle: React.CSSProperties = {
    maxWidth: "38rem",
    margin: "1.75rem 0 0",
    color: "var(--color-silver-300)",
    fontSize: "clamp(1.0625rem, 1.25rem + 0.5vw, 1.375rem)",
    lineHeight: 1.85,
  };

  const audienceNoteStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    margin: "1.25rem 0 0",
    color: "var(--color-silver-400)",
    fontSize: "var(--text-sm)",
  };

  const actionsStyle: React.CSSProperties = {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.75rem",
    marginTop: "2.5rem",
  };

  const visualSurfaceStyle: React.CSSProperties = {
    display: "flex",
    minHeight: "clamp(28rem, 48vw, 40rem)",
    flexDirection: "column",
    justifyContent: "space-between",
    overflow: "hidden",
    border: "1px solid rgb(130 196 255 / 18%)",
    borderRadius: "var(--radius-2xl)",
    background: "rgb(11 23 37 / 60%)",
    padding: "clamp(1.5rem, 3vw, 2.5rem)",
    boxShadow: "var(--shadow-xl)",
  };

  const gridPatternStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    zIndex: 0,
    pointerEvents: "none",
    background: "repeating-linear-gradient(0deg, transparent 0 80px, rgb(104 199 255 / 0.03) 80px), repeating-linear-gradient(90deg, transparent 0 80px, rgb(104 199 255 / 0.03) 80px)",
    maskImage: "linear-gradient(90deg, transparent, #000 20%, #000 80%, transparent)",
  };

  return (
    <StaticSection id="home" style={{ position: "relative", isolation: "isolate", overflow: "hidden", paddingBlock: "clamp(5rem, 10vw, 9rem)", background: "var(--hero-gradient)" }}>
      <div style={gridPatternStyle} aria-hidden="true" />
      <Container style={{ display: "grid", gridTemplateColumns: "minmax(0, 0.9fr) minmax(0, 1.1fr)", alignItems: "center", gap: "clamp(2rem, 4vw, 4rem)" }}>
        <div style={copyStyle}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{hero.eyebrow}</p>
          <p style={taglineStyle}>{hero.tagline}</p>
          <h1 style={titleStyle}>{hero.title}</h1>
          <p style={descriptionStyle}>{hero.description}</p>
          <p style={audienceNoteStyle}><span style={{ width: "0.5rem", height: "0.5rem", flex: "0 0 auto", borderRadius: "50%", background: "var(--color-electric)" }} aria-hidden="true" />{hero.note}</p>
          <div style={actionsStyle}>
            <ButtonLink href={hero.actions[0].href} size="large">{hero.actions[0].label}</ButtonLink>
            <ButtonLink href={hero.actions[1].href} variant="secondary" size="large">{hero.actions[1].label}</ButtonLink>
          </div>
        </div>
        <div style={{ minWidth: 0, padding: "clamp(0.5rem, 1.5vw, 1rem)" }}>
          <div style={visualSurfaceStyle}>
            <PromoVideo />
            <p style={{ color: "var(--color-silver-400)", fontSize: "var(--text-sm)" }}>Modern Life Network Incorporated</p>
          </div>
        </div>
      </Container>
    </StaticSection>
  );
}
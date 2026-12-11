import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

export function AudienceSection() {
  const { audiences } = getPublicContentSource().getHomepage();

  const audienceImages = [
    { src: "/images/home-audience.webp", alt: "A Filipino family enjoying a comfortable evening at home" },
    { src: "/images/business-audience.webp", alt: "A small business owner welcoming a customer" },
    { src: "/images/facility-audience.webp", alt: "An electrical facilities professional reviewing a work plan" },
  ];

  const cardStyle: React.CSSProperties = {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    minHeight: "26rem",
    overflow: "hidden",
    border: "1px solid var(--color-silver-800)",
    borderTop: "3px solid var(--color-electric)",
    borderRadius: "var(--radius-xl)",
    background: "var(--color-ink-light)",
    padding: "clamp(1.5rem, 2.5vw, 2rem)",
    boxShadow: "var(--shadow-md)",
    transition: "transform var(--transition-base), box-shadow var(--transition-base), border-color var(--transition-base)",
    willChange: "transform, box-shadow, border-color",
  };

  return (
    <StaticSection id="audiences" className="audience-section" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
      <Container>
        <Reveal direction="up">
          <SectionHeading
            description={audiences.description}
            eyebrow={audiences.eyebrow}
            title={audiences.title}
          />
        </Reveal>
        <div className="showroom-audience-grid">
          {audiences.paths.map((path, index) => (
            <Reveal key={path.audience} direction="up" delay={index * 55}>
              <article style={cardStyle}>
                <div style={{ position: "relative", width: "calc(100% + clamp(3rem, 5vw, 4rem))", height: "14rem", flex: "0 0 auto", overflow: "hidden", margin: "calc(clamp(1.5rem, 2.5vw, 2rem) * -1)", marginBottom: "1.5rem", borderRadius: "calc(var(--radius-xl) - clamp(1.5rem, 2.5vw, 2rem)) calc(var(--radius-xl) - clamp(1.5rem, 2.5vw, 2rem)) 0 0" }}>
                  <Image alt={audienceImages[index].alt} src={audienceImages[index].src} width="1200" height="800" loading="lazy" style={{ display: "block", width: "100%", maxWidth: "none", height: "100%", objectFit: "cover" }} />
                </div>
                <p style={{ margin: "0 0 1.25rem", color: "var(--color-electric)", fontSize: "var(--text-xs)", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{path.audience}</p>
                <span style={{ position: "absolute", top: "2.5rem", right: "1.5rem", color: "var(--color-electric)", fontFamily: "var(--font-display)", fontSize: "clamp(3.5rem, 5vw, 5rem)", fontWeight: 800, lineHeight: 1, WebkitTextStroke: "1px rgb(255 255 255 / 60%)", textShadow: "0 2px 16px rgb(7 16 30 / 50%)" }} aria-hidden="true">0{index + 1}</span>
                <h3 style={{ margin: 0, color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2vw, 2rem)", lineHeight: 1.2 }}>{path.title}</h3>
                <p style={{ margin: "1rem 0 1.75rem", color: "var(--color-silver-400)", lineHeight: 1.7 }}>{path.description}</p>
                <ButtonLink href={path.action.href} variant="secondary" style={{ alignSelf: "flex-start", marginTop: "auto" }}>{path.action.label}</ButtonLink>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </StaticSection>
  );
}
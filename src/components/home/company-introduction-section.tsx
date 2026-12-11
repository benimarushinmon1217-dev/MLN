import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

export function CompanyIntroductionSection() {
  const companyIntroduction = getPublicContentSource().getCompanyIntroduction();

  const videoStyle: React.CSSProperties = {
    position: "relative",
    borderRadius: "var(--radius-2xl)",
    overflow: "hidden",
    border: "1px solid var(--color-silver-800)",
    background: "var(--color-ink-light)",
    boxShadow: "var(--shadow-xl)",
    aspectRatio: "16 / 9",
  };

  return (
    <StaticSection id="about" className="company-intro-section" style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)" }}>
      <Container className="company-intro-section__grid">
        <div className="company-intro-section__copy">
          <Reveal direction="left">
            <SectionHeading
              description={companyIntroduction.description}
              eyebrow="About MLN"
              title={companyIntroduction.title}
            />
          </Reveal>
          <Reveal direction="left" delay={50}>
            <p style={{ marginTop: "var(--space-lg)", color: "var(--color-silver-300)", lineHeight: 1.8, fontSize: "var(--text-lg)" }}>{companyIntroduction.detail}</p>
          </Reveal>
          <Reveal direction="left" delay={100}>
            <ButtonLink href="/about" variant="secondary" style={{ marginTop: "var(--space-lg)" }}>About Us</ButtonLink>
          </Reveal>
        </div>
        <Reveal direction="right" delay={50}>
          <div style={videoStyle}>
            <Image alt="Modern Life Network office location" src="/images/office-location.webp" fill sizes="(max-width: 1023px) 100vw, 50vw" style={{ objectFit: "cover" }} />
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}
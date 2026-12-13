import { ApprovedImage } from "@/components/content/approved-image";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

export function CompanyIntroductionSection() {
  const companyIntroduction = getPublicContentSource().getCompanyIntroduction();

  return (
    <StaticSection id="about" className="company-intro-section" kinetic={{ variant: "constellation", intensity: "low", density: "sparse", placement: "left" }}>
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
            <p className="company-intro-section__detail">{companyIntroduction.detail}</p>
          </Reveal>
          <Reveal direction="left" delay={100}>
            <ButtonLink href="/about" variant="secondary" className="company-intro-section__link">
              About Us
            </ButtonLink>
          </Reveal>
        </div>
        <Reveal direction="right" delay={50}>
          <figure className="company-intro-section__image">
            <ApprovedImage
              alt="Modern Life Network office location"
              src="/images/office-location.webp"
              fill
              sizes="(max-width: 1023px) 100vw, 52vw"
              style={{ objectFit: "cover" }}
            />
            <figcaption>Modern Life Network Incorporated · Lipa City, Batangas</figcaption>
          </figure>
        </Reveal>
      </Container>
    </StaticSection>
  );
}

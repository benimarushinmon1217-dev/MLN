import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";

export async function CompanyIntroductionSection() {
  const companyIntroduction = await getPublicContentSource().getCompanyIntroduction();

  return (
    <Section className="company-introduction" id="about">
      <Container className="company-introduction__grid">
        <SectionHeading
          description={companyIntroduction.description}
          eyebrow="About MLN"
          title={companyIntroduction.title}
        />
        <div className="company-introduction__content">
          <p className="company-introduction__status">{companyIntroduction.statusLabel}</p>
          <p>{companyIntroduction.detail}</p>
          <ButtonLink href="/about" variant="secondary">
            About Us
          </ButtonLink>
        </div>
      </Container>
    </Section>
  );
}

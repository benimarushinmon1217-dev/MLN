import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

export function FinalCtaSection() {
  const { finalCta } = getPublicContentSource().getHomepage();

  return (
    <StaticSection className="home-final-cta">
      <Container className="home-final-cta__inner">
        <Reveal direction="left">
          <div className="home-final-cta__copy">
            <p className="section-heading__eyebrow">{finalCta.eyebrow}</p>
            <h2>{finalCta.title}</h2>
            <p>{finalCta.description}</p>
          </div>
        </Reveal>
        <Reveal direction="right">
          <div className="home-final-cta__actions">
            <ButtonLink href={finalCta.actions[0].href} variant="primary" size="large">
              {finalCta.actions[0].label}
            </ButtonLink>
            <ButtonLink href={finalCta.actions[1].href} variant="secondary" size="large">
              {finalCta.actions[1].label}
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}

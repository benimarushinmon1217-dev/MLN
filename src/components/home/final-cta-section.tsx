import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";

export async function FinalCtaSection() {
  const { finalCta } = await getPublicContentSource().getHomepage();

  return (
    <StaticSection className="final-cta">
      <Container className="final-cta__inner">
        <div className="final-cta__copy">
          <p className="section-heading__eyebrow">{finalCta.eyebrow}</p>
          <h2>{finalCta.title}</h2>
          <p>{finalCta.description}</p>
        </div>
        <div className="final-cta__actions">
          <ButtonLink href={finalCta.actions[0].href} variant="light">
            {finalCta.actions[0].label}
          </ButtonLink>
          <ButtonLink href={finalCta.actions[1].href} variant="outline-light">
            {finalCta.actions[1].label}
          </ButtonLink>
        </div>
      </Container>
    </StaticSection>
  );
}

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { safeContentLink } from "@/lib/publication";
import { toTitleCase } from "@/lib/typography";

export function FinalCtaSection() {
  const { finalCta } = getPublicContentSource().getHomepage();
  const canUsePrimary = safeContentLink(finalCta.actions[0].href);
  const primary = canUsePrimary
    ? finalCta.actions[0] : { href: "/contact/#official-channels", label: "Contact MLN" };

  return (
    <StaticSection className="home-final-cta" kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "right" }}>
      <Container className="home-final-cta__inner">
        <Reveal direction="left">
          <div className="home-final-cta__copy">
            <p className="section-heading__eyebrow">{finalCta.eyebrow}</p>
            <h2>{toTitleCase(finalCta.title)}</h2>
            <p>{canUsePrimary ? finalCta.description : "Find corporate office information and confirmed ways to reach Modern Life Network Incorporated."}</p>
          </div>
        </Reveal>
        <Reveal direction="right">
          <div className="home-final-cta__actions">
            <ButtonLink href={primary.href} variant="primary" size="large">
              {toTitleCase(primary.label)}
            </ButtonLink>
            <ButtonLink href={finalCta.actions[1].href} variant="secondary" size="large">
              {toTitleCase(finalCta.actions[1].label)}
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}

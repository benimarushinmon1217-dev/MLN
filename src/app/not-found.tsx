import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";

export default function NotFound() {
  return (
    <>
      <PageHero title="Page Not Found" description="The requested page may have moved or been withdrawn." eyebrow="404"
        kinetic={{ variant: "signal", intensity: "low", density: "sparse", placement: "center" }} />
      <Section className="content-page-section" kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "right" }}>
        <Container>
          <div className="hero-section__actions" style={{ marginTop: 0 }}>
            <ButtonLink href="/">Return to Homepage</ButtonLink>
            <ButtonLink href="/products/" variant="secondary">Browse Products</ButtonLink>
            <ButtonLink href="/search/" variant="secondary">Search the Showroom</ButtonLink>
          </div>
        </Container>
      </Section>
    </>
  );
}

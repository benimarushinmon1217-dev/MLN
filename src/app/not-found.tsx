import { ButtonLink } from "@/components/ui/button-link";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";

export default function NotFound() {
  return (
    <>
      <PageHero title="Page not found" description="The requested page may have moved or been withdrawn." eyebrow="404"
        kinetic={{ variant: "signal", intensity: "low", density: "sparse", placement: "center" }} />
      <Section kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "right" }}>
        <ButtonLink href="/">Return to homepage</ButtonLink>
      </Section>
    </>
  );
}

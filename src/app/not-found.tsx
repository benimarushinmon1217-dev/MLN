import { ButtonLink } from "@/components/ui/button-link";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";

export default function NotFound() {
  return (
    <>
      <PageHero title="Page not found" description="The requested page may have moved or been withdrawn." eyebrow="404" />
      <Section>
        <ButtonLink href="/">Return to homepage</ButtonLink>
      </Section>
    </>
  );
}

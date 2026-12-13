import type { ReactNode } from "react";
import { PageTransition } from "@/components/layout/page-transition";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";

export function SilvaPage({ title, description, children, eyebrow = "Modern Life Network" }: {
  title: string; description: string; children: ReactNode; eyebrow?: string;
}) {
  return <PageTransition>
    <PageHero eyebrow={eyebrow} title={title} description={description} />
    <Section className="silva-section">
      <Container className="silva-content">{children}</Container>
    </Section>
  </PageTransition>;
}

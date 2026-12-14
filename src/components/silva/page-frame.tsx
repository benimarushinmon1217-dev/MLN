import type { ReactNode } from "react";
import { PageTransition } from "@/components/layout/page-transition";
import { Container } from "@/components/ui/container";
import type { KineticGeometryProps } from "@/components/ui/kinetic-geometry";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { ProductToolsNav, type ProductToolsPage } from "./product-tools-nav";

export function SilvaPage({ title, description, children, eyebrow = "Modern Life Network", kinetic, contentKinetic, productTab }: {
  title: string; description: string; children: ReactNode; eyebrow?: string; productTab?: ProductToolsPage;
  kinetic?: KineticGeometryProps; contentKinetic?: KineticGeometryProps;
}) {
  return <PageTransition>
    <PageHero eyebrow={eyebrow} title={title} description={description} kinetic={kinetic} />
    <Section className="silva-section" kinetic={contentKinetic}>
      <Container className="silva-content">{productTab ? <ProductToolsNav active={productTab} /> : null}{children}</Container>
    </Section>
  </PageTransition>;
}

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { ProductCard } from "./product-card";
import { Reveal } from "@/components/ui/reveal";

export function ProductsSection() {
  const contentSource = getPublicContentSource();
  const homepage = contentSource.getHomepage();
  const products = contentSource.getProducts();
  const sectionContent = homepage.products;

  return (
    <StaticSection id="products" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
      <Container>
        <Reveal direction="up">
          <SectionHeading
            description={sectionContent.description}
            eyebrow={sectionContent.eyebrow}
            title={sectionContent.title}
          />
        </Reveal>
        <Reveal stagger direction="up">
          <div className="showroom-home-products">
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </Reveal>
        <Reveal direction="up">
          <div style={{ display: "flex", justifyContent: "center", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
            <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">{sectionContent.viewAll.label}</ButtonLink>
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { ProductCard } from "./product-card";

export async function ProductsSection() {
  const contentSource = getPublicContentSource();
  const [homepage, products] = await Promise.all([
    contentSource.getHomepage(),
    contentSource.getProducts(),
  ]);
  const sectionContent = homepage.products;

  return (
    <StaticSection id="products" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
      <Container>
        <SectionHeading
          description={sectionContent.description}
          eyebrow={sectionContent.eyebrow}
          title={sectionContent.title}
        />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "clamp(1rem, 2vw, 1.5rem)", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
          <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">{sectionContent.viewAll.label}</ButtonLink>
        </div>
      </Container>
    </StaticSection>
  );
}
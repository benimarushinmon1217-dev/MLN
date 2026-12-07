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
    <StaticSection className="products-section" id="products">
      <Container>
        <div className="products-section__heading">
          <SectionHeading
            description={sectionContent.description}
            eyebrow={sectionContent.eyebrow}
            title={sectionContent.title}
          />
        </div>
        <div className="products-grid" id="product-list">
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
        <div className="products-section__footer">
          <ButtonLink href={sectionContent.viewAll.href} variant="secondary">
            {sectionContent.viewAll.label}
          </ButtonLink>
        </div>
      </Container>
    </StaticSection>
  );
}

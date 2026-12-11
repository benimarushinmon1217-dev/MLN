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
    <StaticSection id="products" className="home-products-section light-section">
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
            {products.map((product, index) => (
              <ProductCard key={product.slug} product={product} priority={index === 0} />
            ))}
          </div>
        </Reveal>
        <Reveal direction="up">
          <div className="home-section-action">
            <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">
              {sectionContent.viewAll.label}
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </StaticSection>
  );
}

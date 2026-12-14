import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { selectFeatured } from "@/lib/atlas-content";
import { ProductCard } from "./product-card";
import { Reveal } from "@/components/ui/reveal";

export function ProductsSection() {
  const contentSource = getPublicContentSource();
  const homepage = contentSource.getHomepage();
  const products = contentSource.getProducts();
  const selectedProducts = selectFeatured(products, homepage.featuredProductIds, products.filter((product) => product.showInListings !== false));
  const spotlightProducts = products.filter((product) => product.spotlight && product.showInListings !== false);
  const spotlightIds = new Set(spotlightProducts.map((product) => product.id));
  const listedProducts = [...spotlightProducts, ...selectedProducts.filter((product) => !spotlightIds.has(product.id))];
  const sectionContent = homepage.products;

  return (
    <StaticSection id="products" className="home-products-section light-section" kinetic={{ variant: "orbital", intensity: "low", density: "sparse", placement: "right" }}>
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
            {listedProducts.map((product) => (
              <ProductCard key={product.slug} product={product} />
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

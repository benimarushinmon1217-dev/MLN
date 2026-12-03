import { ProductCard } from "@/components/home/product-card";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

export const revalidate = 60;

export async function generateMetadata() {
  const content = await getPublicContentSource().getProductsPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/products",
  });
}

export default async function ProductsPage() {
  const contentSource = getPublicContentSource();
  const [content, products] = await Promise.all([
    contentSource.getProductsPage(),
    contentSource.getProducts(),
  ]);

  return (
    <>
      <PageHero
        className="page-hero--products"
        description={content.hero.description}
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
      />
      <Section className="content-page-section">
        <Container>
          <div className="products-page__notice">{content.notice}</div>
          <div className="products-grid products-page__grid">
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </Container>
      </Section>
      <Section className="content-page-cta">
        <Container className="content-page-cta__inner">
          <div>
            <p className="content-label">{content.cta.eyebrow}</p>
            <h2>{content.cta.title}</h2>
            <p>{content.cta.description}</p>
          </div>
          <ButtonLink href={content.cta.action.href}>{content.cta.action.label}</ButtonLink>
        </Container>
      </Section>
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

type ProductDetailPageProps = {
  params: Promise<{ slug: string }>;
};

async function findProduct(slug: string) {
  const products = await getPublicContentSource().getProducts();
  return products.find((product) => product.slug === slug);
}

export async function generateStaticParams() {
  const products = await getPublicContentSource().getProducts();
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await findProduct(slug);

  return product
    ? createPageMetadata({
        title: product.name,
        description: product.shortDescription,
        pathname: `/products/${product.slug}`,
        noIndex: product.isPlaceholder,
      })
    : {};
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug } = await params;
  const product = await findProduct(slug);

  if (!product) {
    notFound();
  }

  return (
    <>
      <PageHero
        description={product.shortDescription}
        eyebrow="Product information placeholder"
        title={product.name}
      />
      <Section className="content-page-section">
        <Container className="detail-layout">
          <div
            aria-label="Product image placeholder; official product imagery has not been supplied"
            className="detail-image-placeholder"
            role="img"
          >
            Official product imagery pending
          </div>
          <div className="detail-copy">
            <p className="content-label">{product.category}</p>
            <h2>Product details pending</h2>
            <p>
              MLN has not yet supplied approved product information for publication. Technical
              specifications, performance claims, pricing, certifications, and warranty details
              are intentionally not stated.
            </p>
            <div className="detail-actions">
              <ButtonLink href="/products" variant="secondary">
                Back to Products
              </ButtonLink>
              <ButtonLink href="/contact">Contact Us</ButtonLink>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

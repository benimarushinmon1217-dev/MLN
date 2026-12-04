import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

export const revalidate = 60;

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
        className="page-hero--product-detail"
        description={product.shortDescription}
        eyebrow={product.isPlaceholder ? "Product information placeholder" : product.category}
        title={product.name}
      />
      <Section className="content-page-section">
        <Container className="detail-layout">
          {product.image ? (
            <div className="detail-image-media">
              <Image
                alt={product.image.alt}
                className="detail-image-media__content"
                fill
                sizes="(max-width: 56rem) calc(100vw - 3rem), 42vw"
                unoptimized={product.image.src.startsWith("/api/media/")}
                src={product.image.src}
              />
            </div>
          ) : (
            <div
              aria-label="Product image placeholder; official product imagery has not been supplied"
              className="detail-image-placeholder"
              role="img"
            >
              Official product imagery pending
            </div>
          )}
          <div className="detail-copy">
            <p className="content-label">{product.category}</p>
            {product.isPlaceholder ? (
              <>
                <h2>Product details pending</h2>
                <p>
                  MLN has not yet supplied approved product information for publication. Technical
                  specifications, performance claims, pricing, certifications, and warranty details
                  are intentionally not stated.
                </p>
              </>
            ) : (
              <>
                <h2>{product.name}</h2>
                <p>{product.shortDescription}</p>
                {product.body?.split(/\n\s*\n/).map((paragraph, index) => <p key={`${product.slug}-body-${index}`}>{paragraph}</p>)}
              </>
            )}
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

import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

type ProductDetailPageProps = {
  params: Promise<{ slug: string }>;
};

function findProduct(slug: string) {
  const products = getPublicContentSource().getProducts();
  return products.find((product) => product.slug === slug);
}

export function generateStaticParams() {
  const products = getPublicContentSource().getProducts();
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = findProduct(slug);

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
  const product = findProduct(slug);

  if (!product) {
    notFound();
  }

  const allProducts = getPublicContentSource().getProducts();
  const siblings = allProducts.filter((p) => p.slug !== slug && !p.isPlaceholder);

  const heroGradientStyle: React.CSSProperties = {
    position: "relative",
    isolation: "isolate",
    overflow: "hidden",
    paddingBlock: "clamp(4rem, 8vw, 6rem)",
    background: "var(--hero-gradient)",
  };

  return (
    <>
      <section style={heroGradientStyle} id="product-hero">
        <Container style={{ textAlign: "center", maxWidth: "48rem" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{product.isPlaceholder ? "Product information placeholder" : product.category}</p>
          <h1 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2.5rem, 5vw, 4rem)", letterSpacing: "-0.04em", lineHeight: 1.05 }}>{product.name}</h1>
          <p style={{ color: "var(--color-silver-300)", fontSize: "var(--text-lg)", lineHeight: 1.7, maxWidth: "42rem", margin: "0 auto" }}>{product.shortDescription}</p>
        </Container>
      </section>

      <Section className="content-page-section" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          <div className="showroom-product-detail">
            <div>
              {product.image ? (
                <div style={{ position: "relative", aspectRatio: "4 / 3", borderRadius: "var(--radius-2xl)", overflow: "hidden", border: "1px solid var(--color-silver-800)", boxShadow: "var(--shadow-xl)" }}>
                  <Image alt={product.image.alt} src={product.image.src} fill sizes="(max-width: 56rem) calc(100vw - 3rem), 50vw" style={{ objectFit: "contain" }} />
                </div>
              ) : (
                <div aria-label="Product image placeholder; official product imagery has not been supplied" style={{ position: "relative", borderRadius: "var(--radius-2xl)", overflow: "hidden", border: "1px solid var(--color-silver-800)", background: "var(--color-silver-900)", aspectRatio: "4 / 3", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-silver-600)" }} role="img">
                  Official product imagery pending
                </div>
              )}
            </div>

            <div style={{ padding: "clamp(1rem, 2vw, 1.5rem)" }}>
              <p className="eyebrow" style={{ color: "var(--color-electric)" }}>{product.category}</p>
              <h2 style={{ margin: "var(--space-xs) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.04em", lineHeight: 1.1 }}>{product.name}</h2>
              <p style={{ color: "var(--color-silver-300)", lineHeight: 1.8, marginBottom: "var(--space-lg)" }}>{product.shortDescription}</p>

              {product.isPlaceholder ? (
                <div style={{ border: "1px solid var(--color-silver-700)", borderRadius: "var(--radius-xl)", background: "var(--color-ink-light)", padding: "var(--space-xl)" }}>
                  <h3 style={{ margin: "0 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-2xl)" }}>Product details pending</h3>
                  <p style={{ color: "var(--color-silver-400)", lineHeight: 1.7 }}>
                    MLN has not yet supplied approved product information for publication. Technical
                    specifications, performance claims, pricing, certifications, and warranty details
                    are intentionally not stated.
                  </p>
                </div>
              ) : (
                <>
                  {product.body?.split(/\n\s*\n/).map((paragraph, index) => (
                    <p key={`${product.slug}-body-${index}`} style={{ color: "var(--color-silver-300)", lineHeight: 1.8, marginBottom: "var(--space-md)" }}>{paragraph}</p>
                  ))}

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-md)", marginTop: "var(--space-xl)" }}>
                    <ButtonLink href="/products" variant="secondary">Back to Products</ButtonLink>
                    <ButtonLink href="/contact" variant="primary">Contact Us</ButtonLink>
                  </div>
                </>
              )}
            </div>
          </div>
        </Container>
      </Section>

      {siblings.length > 0 && (
        <Section style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)" }}>
          <Container>
            <div style={{ textAlign: "center", maxWidth: "48rem", margin: "0 auto var(--space-xl)" }}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Related Products</p>
              <h2 style={{ margin: "var(--space-sm) 0", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.04em" }}>Explore the VoltShield Collection</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "clamp(1rem, 2vw, 1.5rem)" }}>
              {siblings.map((sibling) => (
                <article key={sibling.slug} className="card" style={{ textAlign: "center", padding: "var(--space-lg)" }}>
                  {sibling.image ? (
                    <div style={{ position: "relative", borderRadius: "var(--radius-lg)", overflow: "hidden", margin: "calc(var(--space-lg) * -1) calc(var(--space-lg) * -1) var(--space-lg)", aspectRatio: "4 / 3" }}>
                      <Image alt={sibling.image.alt} src={sibling.image.src} fill sizes="(max-width: 56rem) calc(100vw - 3rem), 30vw" style={{ objectFit: "cover" }} />
                    </div>
                  ) : (
                    <div style={{ borderRadius: "var(--radius-lg)", overflow: "hidden", margin: "calc(var(--space-lg) * -1) calc(var(--space-lg) * -1) var(--space-lg)", aspectRatio: "4 / 3", background: "var(--color-silver-900)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-silver-600)" }} role="img" aria-label="Product image placeholder">
                      Image pending
                    </div>
                  )}
                  <p className="eyebrow" style={{ color: "var(--color-electric)", marginBottom: "var(--space-xs)" }}>{sibling.category}</p>
                  <h3 style={{ margin: "0 0 var(--space-sm)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>{sibling.name}</h3>
                  <p style={{ color: "var(--color-silver-400)", lineHeight: 1.7, marginBottom: "var(--space-md)" }}>{sibling.shortDescription}</p>
                  <ButtonLink href={`/products/${sibling.slug}`} variant="secondary" size="small">View Details</ButtonLink>
                </article>
              ))}
            </div>
          </Container>
        </Section>
      )}
    </>
  );
}
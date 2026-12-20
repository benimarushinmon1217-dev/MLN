import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { ApprovedImage } from "@/components/content/approved-image";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getProductDiscovery, getPublicContentSource, getPublicResources } from "@/lib/content-source";
import { createPageMetadata, getPublicSiteUrl, isPublicIndexDisabled } from "@/lib/metadata";
import { JsonLd } from "@/components/content/json-ld";
import { PageTransition } from "@/components/layout/page-transition";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { ProductGallery } from "@/components/silva/product-gallery";
import { ProductToolsNav } from "@/components/silva/product-tools-nav";
import { ShortlistButton } from "@/components/silva/shortlist-button";
import { ShareActions } from "@/components/silva/share-actions";
import { detailParams } from "@/lib/publication";
import { breadcrumbs } from "@/lib/structured-data";
import { formatSpecification, missingSpecification, productHref, selectionHref, specificationFields } from "@/lib/product-discovery";
import { toTitleCase } from "@/lib/typography";

type ProductDetailPageProps = {
  params: Promise<{ slug: string }>;
};

function findProduct(slug: string) {
  const products = getPublicContentSource().getProducts();
  return products.find((product) => product.slug === slug);
}

export function generateStaticParams() {
  const products = getPublicContentSource().getProducts();
  return detailParams(products.map(({ slug }) => slug));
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
        seo: product.seo,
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
  const siblingCandidates = allProducts.filter((item) => item.slug !== slug && !item.isPlaceholder);
  const siblings = product.relatedProductIds
    ? product.relatedProductIds.flatMap((id) => siblingCandidates.filter((item) => item.id === id))
    : siblingCandidates;
  const { choices } = getProductDiscovery();
  const productId = product.id ?? product.slug;
  const validIds = choices.map((choice) => choice.id);
  const variants = product.variants ?? [];
  const resources = getPublicResources().filter((resource) => resource.productIds?.includes(slug));
  const gallery = [product.image, ...(product.gallery ?? [])].flatMap((image) => image ? [image] : []);
  const mainFields = specificationFields.filter((field) => field.kind === product.kind &&
    (!variants.length || product.specifications?.[field.id] !== undefined || field.id !== "capacitance"));
  const siteUrl = getPublicSiteUrl();

  return (
    <PageTransition>
    <>
      {siteUrl && !product.isPlaceholder && !product.seo?.noIndex && !isPublicIndexDisabled() ? <JsonLd value={{
        "@context": "https://schema.org", "@type": "Product", name: product.name,
        description: product.shortDescription, category: product.category, url: new URL(productHref(slug), siteUrl).href,
        ...(product.image ? { image: new URL(product.image.src, siteUrl).href } : {}),
      }} /> : null}
      {siteUrl && !product.isPlaceholder && !product.seo?.noIndex && !isPublicIndexDisabled()
        ? <JsonLd value={breadcrumbs(siteUrl, { name: "Products", path: "/products/" }, product.name)} /> : null}
      <section className="product-detail-hero apex-kinetic-section" id="product-hero">
        <KineticGeometry variant="orbital" intensity="low" density="sparse" placement="right" />
        <Container className="product-detail-hero__inner">
          <div className="product-detail-hero__copy">
            <p className="section-heading__eyebrow product-detail-hero__eyebrow">
              {product.isPlaceholder ? "Product information placeholder" : product.category}
            </p>
            <h1 className="product-detail-hero__title">{toTitleCase(product.name)}</h1>
          </div>
          <p className="product-detail-hero__description">{product.shortDescription}</p>
        </Container>
      </section>

      <Section className="content-page-section product-detail-section" kinetic={{ variant: "precision", intensity: "low", density: "sparse", placement: "left" }}>
        <Container>
          <ProductToolsNav active="detail" />
          <div className="showroom-product-detail">
            {gallery.length ? (
              <ProductGallery images={gallery} title={product.name} />
            ) : (
              <div
                className="product-detail__media product-detail__media--placeholder product-detail__media--cardiovolt"
                role="img"
                aria-label={`${product.name}. Product imagery pending.`}
              >
                <span className="product-card__placeholder-name">{product.name}</span>
                <span className="product-card__placeholder-meta">{product.category}</span>
                <span className="product-card__placeholder-note">Product imagery pending</span>
              </div>
            )}

            <div className="product-detail__copy" data-reveal="right">
              <p className="eyebrow">{product.category}</p>
              <h2>{toTitleCase(product.name)}</h2>
              <p className="product-detail__lead">{product.shortDescription}</p>
              {product.priceLabel ? <p className="product-detail__price">{product.priceLabel}</p> : null}

              {variants.length ? (
                <div className="product-detail__variant-group">
                  <p className="product-detail__variant-label">{product.variantLabel ?? "Product variants"}</p>
                  <ul className="product-detail__variants" aria-label={product.variantLabel ?? "Product variants"}>
                    {variants.map((variant) => <li key={variant.id}><a href={`#variant-${variant.id}`}>{variant.name}</a></li>)}
                  </ul>
                </div>
              ) : null}

              {product.isPlaceholder ? (
                <aside className="product-detail__pending">
                  <h3>Product Details Pending</h3>
                  <p>
                    MLN has not yet supplied approved product information for publication. Technical
                    specifications, performance claims, pricing, certifications, and warranty details
                    are intentionally not stated.
                  </p>
                </aside>
              ) : (
                <>
                  <div className="product-detail__body">
                    {product.body?.split(/\n\s*\n/).map((paragraph, index) => (
                      <p key={`${product.slug}-body-${index}`}>{paragraph}</p>
                    ))}
                  </div>
                  <div className="product-detail__actions">
                    <ButtonLink href="/products" transitionTypes={["nav-back"]} variant="secondary">Back to Products</ButtonLink>
                    <ButtonLink href={selectionHref("/contact/", [productId])} variant="primary">Ask About This Product</ButtonLink>
                  </div>
                  <div className="silva-actions silva-product-actions">
                    {variants.length === 0 ? <ShortlistButton id={productId} title={product.name} validIds={validIds} showViewLink /> : null}
                    <a href={selectionHref("/products/compare/", variants.length > 0 ? variants.slice(0, 4).map((variant) => `${productId}~${variant.id}`) : [productId])}>{variants.length > 0 ? "Compare Variants" : "Compare Product"}</a>
                    <ShareActions title={product.name} path={productHref(slug)} />
                  </div>
                </>
              )}
            </div>
          </div>
          {!product.isPlaceholder && <div className="silva-product-facts silva-content">
            <section className="silva-panel" aria-labelledby="product-specifications">
              <h2 id="product-specifications">Documented Specifications</h2>
              <dl>{mainFields.map((field) => <div key={field.id}>
                <dt>{field.name}</dt><dd>{formatSpecification({ kind: product.kind, specifications: product.specifications ?? {} }, field)}</dd>
              </div>)}
              {product.additionalSpecifications?.map((specification) => <div key={specification.label}><dt>{specification.label}</dt><dd>{specification.value}</dd></div>)}
              <div><dt>Approved applications</dt><dd>{product.applications?.join(", ") || missingSpecification}</dd></div></dl>
              {variants.length > 0 && <ul className="silva-list">{variants.map((variant) => {
                const id = `${productId}~${variant.id}`;
                return <li key={variant.id} id={`variant-${variant.id}`}>
                  <h3>{variant.name}</h3>
                  {variant.priceLabel ? <p className="product-detail__price">{variant.priceLabel}</p> : null}
                  <dl>{specificationFields.filter((field) => variant.specifications[field.id] !== undefined).map((field) => <div key={field.id}>
                    <dt>{field.name}</dt><dd>{formatSpecification({ kind: product.kind, specifications: variant.specifications }, field)}</dd>
                  </div>)}</dl>
                  <div className="silva-actions">
                    <ShortlistButton id={id} title={`${product.name} ${variant.name}`} validIds={validIds} showViewLink />
                    <a href={selectionHref("/contact/", [id])}>Ask About {variant.name}</a>
                  </div>
                </li>;
              })}</ul>}
            </section>
            <section className="silva-panel" id="product-resources" aria-labelledby="product-resources-heading">
              <h2 id="product-resources-heading">Product Resources</h2>
              {resources.length ? <ul className="silva-list">{resources.map((resource) => <li key={resource.id}>
                <Link href={`/resources/${resource.routeSlug ?? resource.id}/`}>{resource.title}</Link>
              </li>)}</ul> : <p>Approved documents for this product are pending.</p>}
              <Link className="silva-link" href="/resources/">Browse the resource center</Link>
            </section>
          </div>}
        </Container>
      </Section>

      {siblings.length > 0 ? (
        <Section className="related-products-section" kinetic={{ variant: "orbital", intensity: "low", density: "sparse", placement: "right" }}>
          <Container>
            <div className="section-heading related-products__heading">
              <p className="section-heading__eyebrow">Product collection</p>
              <h2 className="section-heading__title">{slug === "cardiovolt-food-supplement" ? "More Products from MLN" : "Explore the VoltShield Collection"}</h2>
            </div>
            <div className="related-products-grid">
              {siblings.map((sibling) => (
                <article key={sibling.slug} className="related-product">
                  {sibling.image ? (
                    <div className="related-product__media">
                      <ApprovedImage
                        alt={sibling.image.alt}
                        src={sibling.image.src}
                        fill
                        sizes="(max-width: 56rem) calc(100vw - 3rem), 30vw"
                      />
                    </div>
                  ) : (
                    <div className="related-product__media related-product__media--placeholder" role="img" aria-label="Official product imagery has not been supplied">
                      Image pending
                    </div>
                  )}
                  <p className="eyebrow">{sibling.category}</p>
                  <h3 className="related-product__title">{toTitleCase(sibling.name)}</h3>
                  <p className="related-product__description">{sibling.shortDescription}</p>
                  <ButtonLink href={`/products/${sibling.slug}`} variant="secondary" size="small">
                    View Details
                  </ButtonLink>
                </article>
              ))}
            </div>
          </Container>
        </Section>
      ) : null}
    </>
    </PageTransition>
  );
}

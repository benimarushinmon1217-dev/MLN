import Link from "next/link";
import { ProductCard } from "@/components/home/product-card";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { productCategories, productHref } from "@/lib/product-discovery";

export function ProductsPageContent() {
  const contentSource = getPublicContentSource();
  const content = contentSource.getProductsPage();
  const products = contentSource.getProducts();
  const listedProducts = products.filter((product) => product.showInListings !== false);
  const priceProduct = products.find((product) => product.id === content.priceTableProductId);
  const voltShieldPrices = (priceProduct?.variants ?? []).filter((variant) => variant.priceLabel || variant.flyerGuidance);
  const packageOptions = content.packageOptions ?? [];

  return (
    <>
      <section className="page-hero apex-kinetic-section">
        <KineticGeometry variant="orbital" intensity="medium" density="balanced" placement="right" />
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{content.hero.title}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" kinetic={{ variant: "orbital", intensity: "low", density: "sparse", placement: "right" }} style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          <nav className="silva-actions silva-showroom-tools" aria-label="Product discovery">
            <Link href="/products/finder/">Product finder</Link><Link href="/products/compare/">Compare products</Link>
            <Link href="/products/shortlist/">Your shortlist</Link><Link href="/resources/">Product resources</Link>
          </nav>
          <Reveal stagger direction="up">
            <div className="showroom-product-grid">
              {listedProducts.map((product, index) => (
                <ProductCard key={product.slug} product={product} priority={index === 0} />
              ))}
            </div>
          </Reveal>

          <div className="showroom-pricing-grid">
            {voltShieldPrices.length > 0 && <section className="showroom-pricing-panel" aria-labelledby="voltshield-pricing-title">
              <h2 className="section-heading__title" id="voltshield-pricing-title">VoltShield models and listed prices</h2>
              <div className="showroom-table-scroll" role="region" aria-label="VoltShield prices and flyer guidance" tabIndex={0}>
                <table className="showroom-comparison showroom-comparison--price-list">
                  <thead>
                    <tr>
                      <th scope="col">Variant</th>
                      <th scope="col">Listed price and flyer guidance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {voltShieldPrices.map((row) => (
                      <tr key={row.id}>
                        <th scope="row"><a href={productHref(priceProduct!.slug, row.id)}>VoltShield {row.name}</a></th>
                        <td>
                          <strong>{row.priceLabel}</strong>
                          <span className="showroom-price-guide">{row.flyerGuidance}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>}

            {packageOptions.length > 0 && <section className="showroom-pricing-panel" aria-labelledby="package-options-title">
              <h2 className="section-heading__title" id="package-options-title">Package options</h2>
              <div className="showroom-package-grid" aria-label="Available package options">
                {packageOptions.map((option) => (
                  <article
                    aria-label={option.name + ", listed at " + option.price}
                    className={"showroom-package-card showroom-package-card--" + option.tier}
                    key={option.name}
                    tabIndex={0}
                  >
                    <span className="showroom-package-card__tier">{option.label} tier</span>
                    <h3 className="showroom-package-card__name">{option.name}</h3>
                    <p className="showroom-package-card__price">{option.price}</p>
                  </article>
                ))}
              </div>
            </section>}

            <aside className="showroom-pricing-note">
              <p>{content.notice}</p>
            </aside>
          </div>
          <section className="silva-product-categories silva-content" aria-labelledby="product-categories-heading">
            <h2 id="product-categories-heading">Browse by category</h2>
            <ul className="silva-list">{productCategories(products).map((category) => <li key={category.id} id={`category-${category.id}`}>
              <h3>{category.label}</h3>
              <div className="silva-actions">{products.filter((product) => product.categoryId === category.id).map((product) =>
                <a key={product.slug} href={productHref(product.slug)}>{product.name}</a>)}</div>
            </li>)}</ul>
          </section>
        </Container>
      </Section>

      <Section kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "right" }} style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)", borderTop: "1px solid var(--color-silver-800)" }}>
        <Container size="narrow" style={{ textAlign: "center" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Product inquiries</p>
          <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.08 }}>Need more information?</h2>
          <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7, marginBottom: "var(--space-lg)" }}>Ask MLN to confirm current prices, package contents, product availability, and the specifications that fit your site.</p>
          <ButtonLink href="/contact" variant="secondary" size="large">Contact Us</ButtonLink>
        </Container>
      </Section>
    </>
  );
}

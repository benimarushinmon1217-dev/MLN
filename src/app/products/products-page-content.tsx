
import { ProductCard } from "@/components/home/product-card";
import { ProductToolsNav } from "@/components/silva/product-tools-nav";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { productCategories, productHref } from "@/lib/product-discovery";
import { toTitleCase } from "@/lib/typography";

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

      <Section className="content-page-section products-page-section" kinetic={{ variant: "orbital", intensity: "low", density: "sparse", placement: "right" }} style={{ background: "linear-gradient(180deg, var(--apex-visual-canvas) 0%, var(--apex-visual-raised) 100%)" }}>
        <Container>
          <ProductToolsNav active="products" />
          <Reveal stagger direction="up">
            <div className="showroom-product-grid">
              {listedProducts.map((product, index) => (
                <ProductCard key={product.slug} product={product} priority={index === 0} headingLevel="h2" />
              ))}
            </div>
          </Reveal>

          <div className="showroom-pricing-grid">
            {voltShieldPrices.length > 0 && <section className="showroom-pricing-panel" aria-labelledby="voltshield-pricing-title">
              <h2 className="section-heading__title" id="voltshield-pricing-title">VoltShield Models and Listed Prices</h2>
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
              <h2 className="section-heading__title" id="package-options-title">Package Options</h2>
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
            <h2 id="product-categories-heading">Browse by Category</h2>
            <ul className="silva-list">{productCategories(listedProducts).map((category) => <li key={category.id} id={`category-${category.id}`}>
              <h3>{toTitleCase(category.label)}</h3>
              <div className="silva-actions">{listedProducts.filter((product) => product.categoryId === category.id).map((product) =>
                <a key={product.slug} href={productHref(product.slug)}>{toTitleCase(product.name)}</a>)}</div>
            </li>)}</ul>
          </section>
        </Container>
      </Section>

      <Section className="products-page-cta" kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "right" }} style={{ background: "linear-gradient(180deg, var(--apex-visual-raised) 0%, var(--apex-visual-canvas) 100%)", borderTop: "1px solid var(--apex-visual-line)" }}>
        <Container size="narrow" style={{ textAlign: "center" }}>
          <p className="section-heading__eyebrow">Product inquiries</p>
          <h2 className="products-page-cta__title">Need More Information?</h2>
          <p className="products-page-cta__description">Ask MLN to confirm current prices, package contents, product availability, and the specifications that fit your site.</p>
          <ButtonLink href="/contact" variant="secondary" size="large">Contact Us</ButtonLink>
        </Container>
      </Section>
    </>
  );
}

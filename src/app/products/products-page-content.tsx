import { ProductCard } from "@/components/home/product-card";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

const capacitanceVariants = ["30 µF", "60 µF", "120 µF"];

export function ProductsPageContent() {
  const contentSource = getPublicContentSource();
  const content = contentSource.getProductsPage();
  const products = contentSource.getProducts();

  return (
    <>
      <section className="page-hero">
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{content.hero.title}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          <Reveal direction="up">
            <div style={{ marginBottom: "var(--space-3xl)" }}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Product Collection</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Products</h2>
              <p style={{ color: "var(--color-silver-400)", marginBottom: "var(--space-lg)" }}>Explore VoltShield capacitor-based devices and power factor correction equipment supplied by Modern Life Network Incorporated.</p>

              <Reveal stagger direction="up">
                <div className="showroom-product-grid">
                  {products.map((product, index) => (
                    <ProductCard key={product.slug} product={product} priority={index === 0} />
                  ))}
                </div>
              </Reveal>
            </div>
          </Reveal>

          <Reveal>
            <h2 className="section-heading__title" id="variant-comparison">VoltShield Variant Comparison</h2>
            <p className="section-heading__description">The company profile lists three capacitance variants. Contact MLN for specifications and application guidance.</p>
            <table className="showroom-comparison" aria-labelledby="variant-comparison">
              <thead>
                <tr><th scope="col">Variant</th><th scope="col">Capacitance</th></tr>
              </thead>
              <tbody>
                {capacitanceVariants.map((variant) => (
                  <tr key={variant}><th scope="row">VoltShield {variant}</th><td>{variant}</td></tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </Container>
      </Section>

      <Section style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)", borderTop: "1px solid var(--color-silver-800)" }}>
        <Container size="narrow" style={{ textAlign: "center" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Product inquiries</p>
          <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.08 }}>Need more information?</h2>
          <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7, marginBottom: "var(--space-lg)" }}>Ask MLN about product specifications and applications for your site.</p>
          <ButtonLink href="/contact" variant="secondary" size="large">Contact Us</ButtonLink>
        </Container>
      </Section>
    </>
  );
}
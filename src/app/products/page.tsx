import { ProductCard } from "@/components/home/product-card";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const variantComparison = [
  { label: "Model", "30 µF": "VoltShield 30", "60 µF": "VoltShield 60", "120 µF": "VoltShield 120" },
  { label: "Nominal Capacitance", "30 µF": "30 µF", "60 µF": "60 µF", "120 µF": "120 µF" },
  { label: "Rated Voltage", "30 µF": "250 VAC", "60 µF": "450 VAC", "120 µF": "450 VAC" },
  { label: "Frequency", "30 µF": "50/60 Hz", "60 µF": "50/60 Hz", "120 µF": "50/60 Hz" },
  { label: "Dimensions (Ø × H)", "30 µF": "45 × 95 mm", "60 µF": "50 × 120 mm", "120 µF": "65 × 140 mm" },
  { label: "Weight", "30 µF": "0.12 kg", "60 µF": "0.18 kg", "120 µF": "0.28 kg" },
  { label: "Terminal Type", "30 µF": "Fast-on / Screw", "60 µF": "Fast-on / Screw", "120 µF": "Screw" },
  { label: "Protection Class", "30 µF": "IP20", "60 µF": "IP20", "120 µF": "IP20" },
  { label: "Operating Temperature", "30 µF": "-25°C to +70°C", "60 µF": "-25°C to +70°C", "120 µF": "-25°C to +70°C" },
  { label: "Standards", "30 µF": "IEC 60831-1/2", "60 µF": "IEC 60831-1/2", "120 µF": "IEC 60831-1/2" },
];

const applicationCards = [
  { title: "Residential", description: "Single-phase motor starting and power factor correction for air conditioners, pumps, and appliances.", icon: "🏠" },
  { title: "Commercial", description: "Three-phase power factor correction for office buildings, retail spaces, and small industrial facilities.", icon: "🏢" },
  { title: "Industrial", description: "Heavy-duty capacitor banks for manufacturing plants, HVAC systems, and motor control centers.", icon: "🏭" },
  { title: "Renewable Energy", description: "Solar inverter filtering and wind turbine power conditioning applications.", icon: "☀️" },
];

export function generateMetadata() {
  const content = getPublicContentSource().getProductsPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/products",
  });
}

const heroGradientStyle: React.CSSProperties = {
  position: "relative",
  isolation: "isolate",
  overflow: "hidden",
  paddingBlock: "clamp(4rem, 8vw, 6rem)",
  background: "var(--hero-gradient)",
};

const glassCardStyle: React.CSSProperties = {
  background: "rgb(11 23 37 / 80%)",
  backdropFilter: "blur(24px) saturate(180%)",
  WebkitBackdropFilter: "blur(24px) saturate(180%)",
  border: "1px solid rgb(130 196 255 / 12%)",
  borderRadius: "var(--radius-xl)",
};

const tableContainerStyle: React.CSSProperties = {
  overflowX: "auto",
  border: "1px solid var(--color-silver-800)",
  borderRadius: "var(--radius-xl)",
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: "var(--text-sm)",
};

const thStyle: React.CSSProperties = {
  padding: "var(--space-sm) var(--space-md)",
  textAlign: "left",
  color: "var(--color-electric)",
  fontSize: "var(--text-xs)",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  borderBottom: "1px solid var(--color-silver-700)",
  background: "var(--color-ink)",
  position: "sticky",
  top: 0,
  zIndex: 1,
};

const tdStyle: React.CSSProperties = {
  padding: "var(--space-sm) var(--space-md)",
  color: "var(--color-silver-300)",
  borderBottom: "1px solid var(--color-silver-800)",
};

const tdFirstStyle: React.CSSProperties = {
  ...tdStyle,
  color: "var(--color-white)",
  fontWeight: 500,
};

const trHoverStyle: React.CSSProperties = {
  background: "rgb(104 199 255 / 4%)",
};

const applicationGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "clamp(1rem, 2vw, 1.5rem)",
  marginTop: "var(--space-xl)",
};

const applicationCardStyle: React.CSSProperties = {
  ...glassCardStyle,
  padding: "var(--space-lg)",
  textAlign: "center",
  transition: "transform var(--transition-base), box-shadow var(--transition-base), border-color var(--transition-base)",
};

export default function ProductsPage() {
  const contentSource = getPublicContentSource();
  const content = contentSource.getProductsPage();
  const products = contentSource.getProducts();

  return (
    <>
      <section style={heroGradientStyle} id="products-hero">
        <Container style={{ textAlign: "center", maxWidth: "52rem" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{content.hero.eyebrow}</p>
          <h1 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2.5rem, 5vw, 4rem)", letterSpacing: "-0.04em", lineHeight: 1.05 }}>{content.hero.title}</h1>
          <p style={{ color: "var(--color-silver-300)", fontSize: "var(--text-lg)", lineHeight: 1.7, maxWidth: "42rem", margin: "0 auto" }}>{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          <div style={{ marginBottom: "var(--space-xl)" }}>
            <p className="section-heading__eyebrow" style={{ color: "var(--color-gold)" }}>Technical Reference</p>
            <h2 style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>VoltShield Variant Comparison</h2>
            <p style={{ color: "var(--color-silver-400)", maxWidth: "48rem" }}>Compare the three VoltShield capacitor variants to identify the appropriate specification for your application. All values are nominal; confirm exact requirements with qualified personnel.</p>
          </div>

          <div style={tableContainerStyle}>
            <table style={tableStyle} role="table">
              <thead>
                <tr>
                  {Object.keys(variantComparison[0]).map((key) => (
                    <th key={key} style={thStyle}>{key}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {variantComparison.slice(1).map((row, index) => (
                  <tr key={row.label} style={index % 2 === 1 ? trHoverStyle : {}}>
                    {Object.entries(row).map(([key, value]) => (
                      <td key={key} style={key === "label" ? tdFirstStyle : tdStyle}>{value}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 style={{ margin: "var(--space-3xl) 0 var(--space-lg)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Typical Applications</h2>
          <p style={{ color: "var(--color-silver-400)", maxWidth: "48rem", marginBottom: "var(--space-xl)" }}>VoltShield capacitors are designed for power factor correction across residential, commercial, and industrial electrical systems. The following represents common application categories.</p>

          <div style={applicationGridStyle}>
            {applicationCards.map((app) => (
              <article key={app.title} style={applicationCardStyle}>
                <span style={{ fontSize: "3rem", lineHeight: 1, display: "block", marginBottom: "var(--space-md)" }} aria-hidden="true">{app.icon}</span>
                <h3 style={{ margin: "0 0 var(--space-sm)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>{app.title}</h3>
                <p style={{ color: "var(--color-silver-400)", lineHeight: 1.7 }}>{app.description}</p>
              </article>
            ))}
          </div>

          <div style={{ marginTop: "var(--space-3xl)" }}>
            <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Product Collection</p>
            <h2 style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>{content.hero.title}</h2>
            <p style={{ color: "var(--color-silver-400)", marginBottom: "var(--space-lg)" }}>{content.hero.description}</p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "clamp(1rem, 2vw, 1.5rem)" }}>
              {products.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          </div>
        </Container>
      </Section>

      <Section style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)", borderTop: "1px solid var(--color-silver-800)" }}>
        <Container style={{ textAlign: "center", maxWidth: "48rem" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{content.cta.eyebrow}</p>
          <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.08 }}>{content.cta.title}</h2>
          <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7, marginBottom: "var(--space-lg)" }}>{content.cta.description}</p>
          <ButtonLink href={content.cta.action.href} variant="secondary" size="large">{content.cta.action.label}</ButtonLink>
        </Container>
      </Section>
    </>
  );
}
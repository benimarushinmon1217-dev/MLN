import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";

export async function CompanyIntroductionSection() {
  const companyIntroduction = await getPublicContentSource().getCompanyIntroduction();

  return (
    <StaticSection id="about" style={{ background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)" }}>
      <Container style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(22rem, 0.9fr)", alignItems: "center", gap: "clamp(2.5rem, 6vw, 5rem)" }}>
        <div style={{ maxWidth: "52rem" }}>
          <SectionHeading
            description={companyIntroduction.description}
            eyebrow="About MLN"
            title={companyIntroduction.title}
          />
          <p style={{ marginTop: "var(--space-lg)", color: "var(--color-silver-300)", lineHeight: 1.8, fontSize: "var(--text-lg)" }}>{companyIntroduction.detail}</p>
          <ButtonLink href="/about" variant="secondary" style={{ marginTop: "var(--space-lg)" }}>About Us</ButtonLink>
        </div>
        <div style={{ position: "relative", borderRadius: "var(--radius-2xl)", overflow: "hidden", border: "1px solid var(--color-silver-800)", background: "var(--color-ink-light)", boxShadow: "var(--shadow-xl)" }}>
          <div style={{ aspectRatio: "4 / 3", background: "linear-gradient(145deg, var(--color-silver-900), var(--color-ink-light))", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ color: "var(--color-silver-600)", fontSize: "var(--text-lg)" }}>Company imagery pending</span>
          </div>
        </div>
      </Container>
    </StaticSection>
  );
}
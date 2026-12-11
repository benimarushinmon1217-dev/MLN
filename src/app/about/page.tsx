import { ButtonLink } from "@/components/ui/button-link";
import Image from "next/image";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const coreValueEmphasis: Record<string, string> = {
  "Integrity and transparency": "honestly",
  "Quality and reliability": "dependable electrical products",
  "Customer commitment": "Listen to customer needs",
  "Safety and responsibility": "safe electrical practices",
  "Innovation and continuous improvement": "useful technologies",
  "Teamwork and professionalism": "collaboration",
  "Sustainability and efficiency": "responsible energy management",
};

function emphasizeCoreValue(description: string, phrase: string) {
  const phraseStart = description.indexOf(phrase);
  if (phraseStart < 0) return description;

  return (
    <>
      {description.slice(0, phraseStart)}
      <strong style={{ color: "var(--color-electric)" }}>{phrase}</strong>
      {description.slice(phraseStart + phrase.length)}
    </>
  );
}

export function generateMetadata() {
  const { hero } = getPublicContentSource().getAboutPage();

  return createPageMetadata({
    title: hero.title,
    description: hero.description,
    pathname: "/about",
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

const videoStyle: React.CSSProperties = {
  position: "relative",
  borderRadius: "var(--radius-2xl)",
  overflow: "hidden",
  border: "1px solid var(--color-silver-800)",
  background: "var(--color-silver-900)",
  aspectRatio: "16 / 9",
};

const introGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(320px, 0.9fr)",
  gap: "clamp(2rem, 4vw, 3rem)",
  alignItems: "center",
  marginBottom: "var(--space-3xl)",
};

const overviewCardStyle: React.CSSProperties = {
  ...glassCardStyle,
  padding: "clamp(2rem, 4vw, 3rem)",
};

const videoWrapperStyle: React.CSSProperties = {
  ...videoStyle,
};

const purposeGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "clamp(1rem, 2vw, 1.5rem)",
  marginBottom: "var(--space-3xl)",
};

const purposeCardStyle: React.CSSProperties = {
  ...glassCardStyle,
  padding: "var(--space-xl)",
  textAlign: "center",
};

const valuesHeadingStyle: React.CSSProperties = {
  marginBottom: "var(--space-xl)",
};

const valuesGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: "clamp(1rem, 2vw, 1.5rem)",
};

const valueCardStyle: React.CSSProperties = {
  ...glassCardStyle,
  padding: "var(--space-lg)",
};

const leadershipHeadingStyle: React.CSSProperties = {
  marginBottom: "var(--space-xl)",
};

const leadershipGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "clamp(1rem, 2vw, 1.5rem)",
  marginBottom: "var(--space-3xl)",
};

const leaderCardStyle: React.CSSProperties = {
  ...glassCardStyle,
  textAlign: "center",
  padding: "var(--space-lg)",
};

const registrationGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(320px, 0.9fr)",
  gap: "clamp(2rem, 4vw, 3rem)",
  marginBottom: "var(--space-3xl)",
};

const registrationDlStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "max-content 1fr",
  gap: "var(--space-sm) var(--space-lg)",
};

const certificateFigureStyle: React.CSSProperties = {
  position: "relative",
  borderRadius: "var(--radius-2xl)",
  overflow: "hidden",
  border: "1px solid var(--color-silver-800)",
  boxShadow: "var(--shadow-xl)",
};

const ctaStyle: React.CSSProperties = {
  background: "linear-gradient(180deg, var(--color-ink-light) 0%, var(--color-ink) 100%)",
  borderTop: "1px solid var(--color-silver-800)",
};

const ctaContainerStyle: React.CSSProperties = {
  textAlign: "center",
  maxWidth: "48rem",
};

export default function AboutPage() {
  const content = getPublicContentSource().getAboutPage();

  return (
    <>
      <section style={heroGradientStyle} id="about-hero">
        <Container style={{ textAlign: "center", maxWidth: "52rem" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{content.hero.eyebrow}</p>
          <h1 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2.5rem, 5vw, 4rem)", letterSpacing: "-0.04em", lineHeight: 1.05 }}>{content.hero.title}</h1>
          <p style={{ color: "var(--color-silver-300)", fontSize: "var(--text-lg)", lineHeight: 1.7, maxWidth: "42rem", margin: "0 auto" }}>{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          <div style={introGridStyle}>
            <div style={overviewCardStyle}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{content.overview.label}</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>{content.overview.title}</h2>
              <p style={{ color: "var(--color-silver-300)", lineHeight: 1.8 }}>{content.overview.description}</p>
            </div>
            <div style={videoWrapperStyle}>
              <video aria-label="Modern Life Network company promotional video" controls preload="metadata" poster="/images/office-location.png" style={{ width: "100%", height: "100%", objectFit: "cover" }}>
                <source src="/videos/mln-company-promo.mp4" type="video/mp4" />
                Your browser does not support the video element.
              </video>
            </div>
          </div>

          <div style={purposeGridStyle}>
            <article style={purposeCardStyle}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Our purpose</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>We make LIFE easier</h2>
              <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{content.purpose}</p>
            </article>
            <article style={purposeCardStyle}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Our mission</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>Our Mission</h2>
              <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{content.mission}</p>
            </article>
            <article style={purposeCardStyle}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Our vision</p>
              <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>Our Vision</h2>
              <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{content.vision}</p>
            </article>
          </div>

          <section aria-labelledby="values-heading" style={{ marginBottom: "var(--space-3xl)" }}>
            <div style={valuesHeadingStyle}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>How we work</p>
              <h2 id="values-heading" style={{ margin: "var(--space-sm) 0", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Our core values</h2>
            </div>
            <div style={valuesGridStyle}>
              {content.values.map((value) => {
                const firstSpace = value.title.indexOf(" ");
                const titleLead = firstSpace < 0 ? value.title : value.title.slice(0, firstSpace);
                const titleRest = firstSpace < 0 ? "" : value.title.slice(firstSpace);
                const phrase = coreValueEmphasis[value.title];

                return (
                  <article key={value.title} style={valueCardStyle}>
                    <h3 style={{ margin: "0 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>
                      <span style={{ color: "var(--color-electric)" }}>{titleLead}</span>{titleRest}
                    </h3>
                    <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{phrase ? emphasizeCoreValue(value.description, phrase) : value.description}</p>
                  </article>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="leadership-heading" style={{ marginBottom: "var(--space-3xl)" }}>
            <div style={leadershipHeadingStyle}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Leadership · Commitment · Excellence</p>
              <h2 id="leadership-heading" style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Our management team</h2>
              <p style={{ color: "var(--color-silver-400)", maxWidth: "48rem" }}>Modern Life Network Incorporated is guided by a leadership team committed to responsible business management, quality service, and long-term relationships with customers and partners.</p>
            </div>
            <div style={leadershipGridStyle}>
              {content.leadership.map((leader) => (
                <article key={leader.name} style={leaderCardStyle}>
                  <div style={{ position: "relative", borderRadius: "var(--radius-xl)", overflow: "hidden", margin: "calc(var(--space-lg) * -1) calc(var(--space-lg) * -1) var(--space-md)", aspectRatio: "1 / 1" }}>
                    <Image alt={leader.image.alt} src={leader.image.src} fill sizes="(max-width: 40rem) 100vw, (max-width: 56rem) 45vw, 30vw" style={{ objectFit: "cover" }} />
                  </div>
                  <h3 style={{ margin: "0 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>{leader.name}</h3>
                  <p style={{ color: "var(--color-silver-400)" }}>{leader.position}</p>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="registration-heading" style={{ marginBottom: "var(--space-3xl)" }}>
            <div style={{ marginBottom: "var(--space-xl)" }}>
              <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Corporate registration</p>
              <h2 id="registration-heading" style={{ margin: "var(--space-sm) 0", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Legal identity</h2>
            </div>
            <div style={registrationGridStyle}>
              <dl style={registrationDlStyle}>
                {content.registration.map((item) => (
                  <div key={item.label}>
                    <dt style={{ color: "var(--color-silver-500)", fontSize: "var(--text-sm)" }}>{item.label}</dt>
                    <dd style={{ color: "var(--color-white)", fontSize: "var(--text-base)", fontWeight: 500 }}>{item.value}</dd>
                  </div>
                ))}
              </dl>
              <figure style={certificateFigureStyle}>
                <Image alt={content.certificate.alt} src={content.certificate.src} fill sizes="(max-width: 56rem) 100vw, 38vw" style={{ objectFit: "cover", aspectRatio: "4 / 3" }} />
                <figcaption style={{ padding: "var(--space-md)", background: "rgb(11 23 37 / 90%)", color: "var(--color-silver-400)", fontSize: "var(--text-sm)", lineHeight: 1.6 }}>
                  Certificate of Incorporation supplied in the company profile.
                  Incorporation alone does not establish product certification or
                  licensing for separately regulated activities.
                </figcaption>
              </figure>
            </div>
            <p style={{ marginTop: "var(--space-lg)", color: "var(--color-silver-500)", fontSize: "var(--text-sm)", lineHeight: 1.6 }}>SEC incorporation establishes the corporation&apos;s legal existence; it does not by itself constitute product certification, an electrical installation license, or authorization for activities requiring separate permits.</p>
          </section>
        </Container>
      </Section>

      <Section style={ctaStyle}>
        <Container style={ctaContainerStyle}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{content.cta.eyebrow}</p>
          <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.08 }}>{content.cta.title}</h2>
          <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7, marginBottom: "var(--space-lg)" }}>{content.cta.description}</p>
          <ButtonLink href={content.cta.action.href} variant="primary" size="large">{content.cta.action.label}</ButtonLink>
        </Container>
      </Section>
    </>
  );
}
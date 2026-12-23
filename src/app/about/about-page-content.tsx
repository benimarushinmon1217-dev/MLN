import { LeadershipMessages } from "@/components/content/leadership-messages";
import { HlsVideo } from "@/components/media/hls-video";
import { ButtonLink } from "@/components/ui/button-link";
import Image from "next/image";
import Link from "next/link";
import { toTitleCase } from "@/lib/typography";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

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

export function AboutPageContent() {
  const content = getPublicContentSource().getAboutPage();

  return (
    <>
      <section className="page-hero apex-kinetic-section">
        <KineticGeometry variant="constellation" intensity="low" density="sparse" placement="right" />
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{toTitleCase(content.hero.title)}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" kinetic={{ variant: "constellation", intensity: "low", density: "sparse", placement: "right" }} style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
        <Container>
          <Reveal direction="left">
            <div className="showroom-registration showroom-about-intro">
              <div className="showroom-about-overview">
                <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>{content.overview.label}</p>
                <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>{toTitleCase(content.overview.title)}</h2>
                <p style={{ color: "var(--color-silver-300)", lineHeight: 1.8 }}>{content.overview.description}</p>
              </div>
              {content.video ? <div className="showroom-about-video">
                <HlsVideo
                  ariaLabel={content.video.label}
                  preload="none"
                  poster={content.video.poster}
                  src={content.video.src}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div> : null}
            </div>
          </Reveal>

          <Reveal direction="up" delay={50}>
            <div className="showroom-purpose">
              <article className="showroom-principle">
                <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Our purpose</p>
                <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>{toTitleCase(content.tagline ?? "Our Purpose")}</h2>
                <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{content.purpose}</p>
              </article>
              <article className="showroom-principle">
                <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Our mission</p>
                <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>Our Mission</h2>
                <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{content.mission}</p>
              </article>
              <article className="showroom-principle">
                <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Our vision</p>
                <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>Our Vision</h2>
                <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{content.vision}</p>
              </article>
            </div>
          </Reveal>

          <Reveal direction="up" delay={100}>
            <section aria-labelledby="values-heading" style={{ marginBottom: "var(--space-3xl)" }}>
              <div style={{ marginBottom: "var(--space-xl)" }}>
                <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>How we work</p>
                <h2 id="values-heading" style={{ margin: "var(--space-sm) 0", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Our Core Values</h2>
              </div>
              <Reveal stagger direction="up">
                <div className="showroom-values-grid">
                  {content.values.map((value) => {
                    const formattedTitle = toTitleCase(value.title);
                    const firstSpace = formattedTitle.indexOf(" ");
                    const titleLead = firstSpace < 0 ? formattedTitle : formattedTitle.slice(0, firstSpace);
                    const titleRest = firstSpace < 0 ? "" : formattedTitle.slice(firstSpace);
                    const phrase = coreValueEmphasis[value.title];

                    return (
                      <article key={value.title} className="showroom-value">
                        <h3 style={{ margin: "0 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>
                          <span style={{ color: "var(--color-electric)" }}>{titleLead}</span>{titleRest}
                        </h3>
                        <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7 }}>{phrase ? emphasizeCoreValue(value.description, phrase) : value.description}</p>
                      </article>
                    );
                  })}
                </div>
              </Reveal>
            </section>
          </Reveal>

          {content.leadership.length > 0 && <Reveal direction="up" delay={150}>
            <section aria-labelledby="leadership-heading" style={{ marginBottom: "var(--space-3xl)" }}>
              <div style={{ marginBottom: "var(--space-xl)" }}>
                <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Leadership &middot; Commitment &middot; Excellence</p>
                <h2 id="leadership-heading" style={{ margin: "var(--space-sm) 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Our Management Team</h2>
                <p style={{ color: "var(--color-silver-400)", maxWidth: "48rem" }}>Modern Life Network Incorporated is guided by a leadership team committed to responsible business management, quality service, and long-term relationships with customers and partners.</p>
              </div>
              <Reveal stagger direction="up">
                <div className="showroom-leadership-grid">
                  {content.leadership.map((leader) => (
                    <article key={leader.name} className="showroom-leader">
                      <div className="showroom-leader__image">
                        <Image alt={leader.image.alt} src={leader.image.src} fill sizes="(max-width: 40rem) 100vw, (max-width: 56rem) 45vw, 30vw" style={{ objectFit: "cover", objectPosition: "center top" }} />
                      </div>
                      <h3 style={{ margin: "0 0 var(--space-xs)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "var(--text-xl)" }}>{leader.name}</h3>
                      <p style={{ color: "var(--color-silver-400)" }}>{leader.position}</p>
                    </article>
                  ))}
                </div>
              </Reveal>
            </section>
          </Reveal>}

          <LeadershipMessages variant="about" />

          {content.registration.length > 0 && <Reveal direction="up" delay={150}>
            <section aria-labelledby="registration-heading" style={{ marginBottom: "var(--space-3xl)" }}>
              <div style={{ marginBottom: "var(--space-xl)" }}>
                <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>Corporate registration</p>
                <h2 id="registration-heading" style={{ margin: "var(--space-sm) 0", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.03em" }}>Legal Identity</h2>
              </div>
              <div className="showroom-registration">
                <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))", gap: "var(--space-md) var(--space-lg)" }}>
                  {content.registration.map((item) => (
                    <div key={item.label}>
                      <dt style={{ color: "var(--color-silver-500)", fontSize: "var(--text-sm)" }}>{item.label}</dt>
                      <dd style={{ color: "var(--color-white)", fontSize: "var(--text-base)", fontWeight: 500 }}>{item.value}</dd>
                    </div>
                  ))}
                </dl>
                {content.certificate ? <figure className="showroom-certificate">
                  <Image alt={content.certificate.alt} src={content.certificate.src} width={1086} height={1448} style={{ display: "block", width: "100%", height: "auto", background: "var(--color-ink-light)" }} />
                  <figcaption style={{ padding: "var(--space-md)", background: "var(--color-ink-light)", color: "var(--color-silver-400)", fontSize: "var(--text-sm)", lineHeight: 1.6 }}>
                    Certificate of Incorporation supplied in the company profile.
                    Incorporation alone does not establish product certification or
                    licensing for separately regulated activities.
                  </figcaption>
                </figure> : null}
              </div>
              <p style={{ marginTop: "var(--space-lg)", color: "var(--color-silver-500)", fontSize: "var(--text-sm)", lineHeight: 1.6 }}>SEC incorporation establishes the corporation&apos;s legal existence; it does not by itself constitute product certification, an electrical installation license, or authorization for activities requiring separate permits.</p>
            </section>
          </Reveal>}
          <nav className="silva-actions" aria-label="Company resources">
            <Link href="/services/">Explore Services</Link><Link href="/products/#product-categories-heading">Browse Product Categories</Link>
            <Link href="/resources/">Corporate Resources</Link><Link href="/contact/">Contact MLN</Link>
          </nav>
        </Container>
      </Section>

      <Section className="showroom-about-cta" kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "center" }}>
        <Container size="narrow" style={{ textAlign: "center", maxWidth: "48rem" }}>
          <p className="section-heading__eyebrow" style={{ color: "var(--color-electric)" }}>We make LIFE easier</p>
          <h2 style={{ margin: "var(--space-sm) 0 var(--space-md)", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(2rem, 3.5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.08 }}>Connect with Modern Life Network</h2>
          <p style={{ color: "var(--color-silver-300)", lineHeight: 1.7, marginBottom: "var(--space-lg)" }}>Find corporate office information for product inquiries, business partnerships and customer assistance.</p>
          <ButtonLink href="/contact" variant="primary" size="large">Contact Us</ButtonLink>
        </Container>
      </Section>
    </>
  );
}

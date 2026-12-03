import { ButtonLink } from "@/components/ui/button-link";
import Image from "next/image";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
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
      <strong className="about-value-emphasis">{phrase}</strong>
      {description.slice(phraseStart + phrase.length)}
    </>
  );
}

export async function generateMetadata() {
  const { hero } = await getPublicContentSource().getAboutPage();

  return createPageMetadata({
    title: hero.title,
    description: hero.description,
    pathname: "/about",
  });
}

export default async function AboutPage() {
  const content = await getPublicContentSource().getAboutPage();

  return (
    <>
      <PageHero
        className="page-hero--about"
        description={content.hero.description}
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
      />
      <Section className="content-page-section">
        <Container>
          <div className="about-intro-layout">
            <div className="about-overview surface-card">
              <p className="content-label">{content.overview.label}</p>
              <h2>{content.overview.title}</h2>
              <p>{content.overview.description}</p>
            </div>
            <div
              className="about-image-placeholder about-image-placeholder--video"
            >
              <video aria-label="Modern Life Network company promotional video" controls preload="metadata" poster="/images/office-location.png">
                <source src="/videos/mln-company-promo.mp4" type="video/mp4" />
                Your browser does not support the video element.
              </video>
            </div>
          </div>
          <div className="about-purpose-grid">
            <article className="placeholder-panel"><p className="content-label">Our purpose</p><h2>We make LIFE easier</h2><p>{content.purpose}</p></article>
            <article className="placeholder-panel"><p className="content-label">Our mission</p><h2>Our Mission</h2><p>{content.mission}</p></article>
            <article className="placeholder-panel"><p className="content-label">Our vision</p><h2>Our Vision</h2><p>{content.vision}</p></article>
          </div>
          <section className="about-subsection" aria-labelledby="values-heading">
            <div className="about-subsection__heading"><p className="content-label">How we work</p><h2 id="values-heading">Our core values</h2></div>
            <div className="about-values-grid">
              {content.values.map((value) => {
                const firstSpace = value.title.indexOf(" ");
                const titleLead = firstSpace < 0 ? value.title : value.title.slice(0, firstSpace);
                const titleRest = firstSpace < 0 ? "" : value.title.slice(firstSpace);
                const phrase = coreValueEmphasis[value.title];

                return (
                  <article className="placeholder-panel" key={value.title}>
                    <h3>
                      <span className="about-value-title__accent">{titleLead}</span>
                      {titleRest}
                    </h3>
                    <p>{phrase ? emphasizeCoreValue(value.description, phrase) : value.description}</p>
                  </article>
                );
              })}
            </div>
          </section>
          <section className="about-subsection" aria-labelledby="leadership-heading">
            <div className="about-subsection__heading"><p className="content-label">Leadership · Commitment · Excellence</p><h2 id="leadership-heading">Our management team</h2><p>Modern Life Network Incorporated is guided by a leadership team committed to responsible business management, quality service, and long-term relationships with customers and partners.</p></div>
            <div className="leadership-grid">
              {content.leadership.map((leader) => <article className="leadership-card" key={leader.name}><div className="leadership-card__image"><Image alt={leader.image.alt} fill sizes="(max-width: 40rem) 100vw, (max-width: 56rem) 45vw, 30vw" src={leader.image.src} /></div><div className="leadership-card__copy"><h3>{leader.name}</h3><p>{leader.position}</p></div></article>)}
            </div>
          </section>
          <section className="about-subsection" aria-labelledby="registration-heading">
            <div className="about-subsection__heading"><p className="content-label">Corporate registration</p><h2 id="registration-heading">Legal identity</h2></div>
            <div className="registration-layout">
              <dl className="registration-list">
                {content.registration.map((item) => (
                  <div key={item.label}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
              <figure className="registration-certificate">
                <div className="registration-certificate__media">
                  <Image
                    alt={content.certificate.alt}
                    fill
                    sizes="(max-width: 56rem) 100vw, 38vw"
                    src={content.certificate.src}
                  />
                </div>
                <figcaption>
                  Certificate of Incorporation supplied in the company profile.
                  Incorporation alone does not establish product certification or
                  licensing for separately regulated activities.
                </figcaption>
              </figure>
            </div>
            <p className="about-legal-note">SEC incorporation establishes the corporation’s legal existence; it does not by itself constitute product certification, an electrical installation license, or authorization for activities requiring separate permits.</p>
          </section>
        </Container>
      </Section>
      <Section className="content-page-cta">
        <Container className="content-page-cta__inner">
          <div>
            <p className="content-label">{content.cta.eyebrow}</p>
            <h2>{content.cta.title}</h2>
            <p>{content.cta.description}</p>
          </div>
          <ButtonLink href={content.cta.action.href}>{content.cta.action.label}</ButtonLink>
        </Container>
      </Section>
    </>
  );
}

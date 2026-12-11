import Image from "next/image";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

export function ContactPageContent() {
  const content = getPublicContentSource().getContactPage();

  return (
    <>
      <section className="page-hero">
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{content.hero.title}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section">
        <Container>
          <Reveal direction="left">
            <div className="contact-grid">
              <div className="contact-information">
                <p className="content-label">{content.information.label}</p>
                <h2>{content.information.title}</h2>
                <p>{content.information.description}</p>
                <dl className="contact-information__list">
                  {content.information.fields.map((item) => (
                    <div key={item.label} className="contact-information__item">
                      <dt>{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="contact-information__map">
                  <Image
                    alt="Company illustration showing the Modern Life Network office building and address in Lipa City, Batangas"
                    fill
                    sizes="(max-width: 56rem) 100vw, 35vw"
                    src="/images/office-location.webp"
                  />
                </div>
              </div>
              <div className="contact-facebook-panel">
                <p className="content-label">{content.facebook.label}</p>
                <h2>{content.facebook.title}</h2>
                <p>{content.facebook.description}</p>
                <a
                  href={content.facebook.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary btn--large"
                >
                  {content.facebook.title}
                </a>
              </div>
            </div>
          </Reveal>
        </Container>
      </Section>
    </>
  );
}
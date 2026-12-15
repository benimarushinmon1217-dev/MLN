import Image from "next/image";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getProductDiscovery, getPublicContentSource, getVerifiedChannels } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { CustomerContact } from "@/components/silva/customer-contact";
import { toTitleCase } from "@/lib/typography";

export function ContactPageContent() {
  const content = getPublicContentSource().getContactPage();
  const channels = getVerifiedChannels();
  const choices = getProductDiscovery({ includeFamilies: true }).choices.map(({ id, title, href }) => ({ id, title, href }));

  return (
    <>
      <section className="page-hero apex-kinetic-section">
        <KineticGeometry variant="convergence" intensity="low" density="sparse" placement="right" />
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{toTitleCase(content.hero.title)}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "right" }}>
        <Container>
          <Reveal direction="left">
            <div className="contact-grid">
              <div className="contact-information">
                <p className="content-label">{content.information.label}</p>
                <h2>{toTitleCase(content.information.title)}</h2>
                <p>{content.information.description}</p>
                <dl className="contact-information__list">
                  {content.information.fields.map((item) => (
                    <div key={item.label} className="contact-information__item">
                      <dt>{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
                {content.officeImage ? <div className="contact-information__map">
                  <Image
                    alt={content.officeImage.alt}
                    fill
                    sizes="(max-width: 56rem) 100vw, 35vw"
                    src={content.officeImage.src}
                  />
                </div> : null}
              </div>
              <div className="contact-facebook-panel" id="official-channels">
                <p className="content-label">{content.facebook.label}</p>
                <h2>{toTitleCase(content.facebook.title)}</h2>
                <p>{content.facebook.description}</p>
                <a
                  aria-label={content.facebook.title + " (opens in a new tab)"}
                  className="contact-facebook-panel__action"
                  href={content.facebook.url}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <svg aria-hidden="true" className="contact-facebook-panel__icon" focusable="false" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="12" fill="#1877f2" />
                    <path d="M13.3 21v-8.2H16l.4-3.2h-3.1V7.5c0-.9.3-1.5 1.6-1.5h1.7V3.2c-.3 0-1.4-.2-2.6-.2-2.6 0-4.4 1.6-4.4 4.5v2.3H7v3.2h2.6V21h3.7Z" fill="#fff" />
                  </svg>
                  <span>{content.facebook.title}</span>
                  <span aria-hidden="true" className="contact-facebook-panel__arrow">↗</span>
                </a>
                <CustomerContact choices={choices} channels={channels} />
                {content.links?.length ? <ul>{content.links.map((item) => <li key={item.href}><a href={item.href}>{item.label}</a></li>)}</ul> : null}
              </div>
            </div>
          </Reveal>
        </Container>
      </Section>
    </>
  );
}

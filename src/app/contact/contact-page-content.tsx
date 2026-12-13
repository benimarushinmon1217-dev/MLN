import Image from "next/image";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getProductDiscovery, getPublicContentSource, getVerifiedChannels } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { CustomerContact } from "@/components/silva/customer-contact";

export function ContactPageContent() {
  const content = getPublicContentSource().getContactPage();
  const channels = getVerifiedChannels();
  const choices = getProductDiscovery().choices.map(({ id, title, href }) => ({ id, title, href }));

  return (
    <>
      <section className="page-hero apex-kinetic-section">
        <KineticGeometry variant="convergence" intensity="low" density="sparse" placement="right" />
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.hero.eyebrow}</p>
          <h1 className="page-hero__title">{content.hero.title}</h1>
          <p className="page-hero__description">{content.hero.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "right" }}>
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
                <h2>Contact channels</h2>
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

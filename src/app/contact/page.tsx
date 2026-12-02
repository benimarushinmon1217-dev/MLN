import { ContactInquiryForm } from "@/components/contact/contact-inquiry-form";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

export async function generateMetadata() {
  const content = await getPublicContentSource().getContactPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/contact",
  });
}

export default async function ContactPage() {
  const content = await getPublicContentSource().getContactPage();

  return (
    <>
      <PageHero
        className="page-hero--contact"
        description={content.hero.description}
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
      />
      <Section className="content-page-section">
        <Container className="contact-layout">
          <div className="contact-information">
            <p className="content-label">{content.information.label}</p>
            <h2>{content.information.title}</h2>
            <p>{content.information.description}</p>
            <dl className="contact-information__list">
              {content.information.fields.map((item) => (
                <div key={item}>
                  <dt>{item}</dt>
                  <dd>{content.information.unavailableValue}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="contact-form-panel">
            <p className="content-label">{content.form.label}</p>
            <h2>{content.form.title}</h2>
            <ContactInquiryForm />
          </div>
        </Container>
      </Section>
    </>
  );
}

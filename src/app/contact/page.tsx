import Image from "next/image";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";
import Link from "next/link";

export async function generateMetadata() {
  const content = getPublicContentSource().getContactPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/contact",
  });
}

export default function ContactPage() {
  const content = getPublicContentSource().getContactPage();

  return (
    <>
      <PageHero
        className="page-hero--contact"
        description={content.hero.description}
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
      />
      <StaticSection className="content-page-section">
        <Container className="contact-layout">
          <div className="contact-information">
            <p className="content-label">{content.information.label}</p>
            <h2>{content.information.title}</h2>
            <p>{content.information.description}</p>
            <dl className="contact-information__list">
              {content.information.fields.map((item) => (
                <div key={item.label}>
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
                src="/images/office-location.png"
              />
            </div>
          </div>
          <div className="contact-facebook-panel">
            <p className="content-label">{content.facebook.label}</p>
            <h2>{content.facebook.title}</h2>
            <p>{content.facebook.description}</p>
            <Link
              href={content.facebook.url}
              target="_blank"
              rel="noopener noreferrer"
              className="button button--primary"
            >
              {content.facebook.title}
            </Link>
          </div>
        </Container>
      </StaticSection>
    </>
  );
}
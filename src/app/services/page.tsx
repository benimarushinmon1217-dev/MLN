import { ServiceCard } from "@/components/home/service-card";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

export async function generateMetadata() {
  const content = await getPublicContentSource().getServicesPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/services",
  });
}

export default async function ServicesPage() {
  const contentSource = getPublicContentSource();
  const [content, services] = await Promise.all([
    contentSource.getServicesPage(),
    contentSource.getServices(),
  ]);
  const showSampleNotice =
    services.length > 0 && services.every((service) => service.isSample);

  return (
    <>
      <PageHero
        className="page-hero--services"
        description={content.hero.description}
        eyebrow={content.hero.eyebrow}
        title={content.hero.title}
      />
      <Section className="content-page-section">
        <Container>
          {showSampleNotice ? <div className="products-page__notice">{content.notice}</div> : null}
          <div className="services-grid services-page__grid">
            {services.map((service) => (
              <ServiceCard key={service.iconLabel} service={service} />
            ))}
          </div>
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

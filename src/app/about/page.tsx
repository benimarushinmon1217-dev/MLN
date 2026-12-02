import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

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
              aria-label={content.imagePlaceholder.accessibleLabel}
              className="about-image-placeholder"
              role="img"
            >
              {content.imagePlaceholder.text}
            </div>
          </div>
          <div className="placeholder-grid">
            {content.pendingSections.map((item) => (
              <article className="placeholder-panel" key={item.title}>
                <p className="content-label">{item.label}</p>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
              </article>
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

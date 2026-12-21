import { LeadershipMessages } from "@/components/content/leadership-messages";
import { BulletinFeed } from "@/components/bulletin/bulletin-feed";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { toTitleCase } from "@/lib/typography";

export function BulletinPageContent() {
  const contentSource = getPublicContentSource();
  const content = contentSource.getBulletinPage();
  const bulletins = contentSource.getBulletins();
  const showDemoNotice =
    bulletins.length > 0 && bulletins.every((entry) => entry.isDemo);

  return (
    <>
      <section className="page-hero apex-kinetic-section">
        <KineticGeometry variant="editorial" intensity="low" density="sparse" placement="right" />
        <Container size="narrow" className="page-hero__inner">
          <p className="section-heading__eyebrow page-hero__eyebrow">{content.eyebrow}</p>
          <h1 className="page-hero__title">{toTitleCase(content.title)}</h1>
          <p className="page-hero__description">{content.description}</p>
        </Container>
      </section>

      <Section className="content-page-section" kinetic={{ variant: "editorial", intensity: "low", density: "sparse", placement: "right" }}>
        <Container>
          <Reveal direction="up">
            {showDemoNotice ? (
              <div className="bulletin-notice">
                {content.notice}
              </div>
            ) : null}
          </Reveal>

          <LeadershipMessages variant="bulletin" />

          <Reveal direction="up" delay={100}>
            <BulletinFeed entries={bulletins} />
          </Reveal>
          <p className="silva-actions"><a href="/feed.xml">Announcement feed (Atom)</a></p>
        </Container>
      </Section>
    </>
  );
}

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { BulletinEmptyState } from "@/components/bulletin/bulletin-empty-state";
import { getPublicContentSource } from "@/lib/content-source";
import { selectFeatured } from "@/lib/atlas-content";
import { BulletinCard } from "./bulletin-card";
import { Reveal } from "@/components/ui/reveal";

export function BulletinSection() {
  const contentSource = getPublicContentSource();
  const homepage = contentSource.getHomepage();
  const entries = contentSource.getBulletins();
  const sectionContent = homepage.bulletin;
  const homepageBulletins = selectFeatured(entries, homepage.featuredBulletinIds, entries.slice(0, 3));

  return (
    <StaticSection id="bulletin-board" className="home-bulletin-section light-section" kinetic={{ variant: "editorial", intensity: "low", density: "sparse", placement: "right" }}>
      <Container>
        <Reveal direction="up">
          <SectionHeading
            description={sectionContent.description}
            eyebrow={sectionContent.eyebrow}
            title={sectionContent.title}
          />
        </Reveal>
        {homepageBulletins.length > 0 ? (
          <>
            <Reveal stagger direction="up">
              <div className="showroom-home-bulletins">
                {homepageBulletins.map((entry, index) => (
                  <BulletinCard entry={entry} key={entry.slug} isFirst={index === 0} />
                ))}
              </div>
            </Reveal>
            <Reveal direction="up">
              <div className="home-section-action">
                <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">
                  {sectionContent.viewAll.label}
                </ButtonLink>
              </div>
            </Reveal>
          </>
        ) : (
          <Reveal direction="up">
            <BulletinEmptyState />
          </Reveal>
        )}
      </Container>
    </StaticSection>
  );
}

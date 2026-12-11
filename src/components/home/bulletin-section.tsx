import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { BulletinEmptyState } from "@/components/bulletin/bulletin-empty-state";
import { getPublicContentSource } from "@/lib/content-source";
import { BulletinCard } from "./bulletin-card";
import { Reveal } from "@/components/ui/reveal";

export function BulletinSection() {
  const contentSource = getPublicContentSource();
  const homepage = contentSource.getHomepage();
  const entries = contentSource.getBulletins();
  const sectionContent = homepage.bulletin;
  const homepageBulletins = entries.slice(0, 3);

  return (
    <StaticSection id="bulletin-board" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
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
              <div style={{ display: "flex", justifyContent: "center", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
                <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">{sectionContent.viewAll.label}</ButtonLink>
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
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { BulletinEmptyState } from "@/components/bulletin/bulletin-empty-state";
import { getPublicContentSource } from "@/lib/content-source";
import { BulletinCard } from "./bulletin-card";

export async function BulletinSection() {
  const contentSource = getPublicContentSource();
  const [homepage, entries] = await Promise.all([
    contentSource.getHomepage(),
    contentSource.getBulletins(),
  ]);
  const sectionContent = homepage.bulletin;
  const homepageBulletins = entries.slice(0, 3);

  return (
    <StaticSection id="bulletin-board" style={{ background: "linear-gradient(180deg, var(--color-ink) 0%, var(--color-ink-light) 100%)" }}>
      <Container>
        <SectionHeading
          description={sectionContent.description}
          eyebrow={sectionContent.eyebrow}
          title={sectionContent.title}
        />
        {homepageBulletins.length > 0 ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) repeat(2, minmax(0, 0.8fr))", gap: "clamp(1rem, 2vw, 1.5rem)", marginTop: "clamp(2rem, 4vw, 3rem)", alignItems: "stretch" }}>
              {homepageBulletins.map((entry, index) => (
                <BulletinCard entry={entry} key={entry.slug} isFirst={index === 0} />
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "center", marginTop: "clamp(2rem, 4vw, 3rem)" }}>
              <ButtonLink href={sectionContent.viewAll.href} variant="secondary" size="large">{sectionContent.viewAll.label}</ButtonLink>
            </div>
          </>
        ) : (
          <BulletinEmptyState />
        )}
      </Container>
    </StaticSection>
  );
}
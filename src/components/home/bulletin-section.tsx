import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { SectionHeading } from "@/components/ui/section-heading";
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
    <Section className="bulletin-section" id="bulletin-board">
      <Container>
        <div className="bulletin-section__heading">
          <SectionHeading
            description={sectionContent.description}
            eyebrow={sectionContent.eyebrow}
            title={sectionContent.title}
          />
        </div>
        <div className="bulletin-grid" id="latest-updates">
          {homepageBulletins.map((entry) => (
            <BulletinCard entry={entry} key={entry.slug} />
          ))}
        </div>
        <div className="bulletin-section__footer">
          <ButtonLink href={sectionContent.viewAll.href} variant="secondary">
            {sectionContent.viewAll.label}
          </ButtonLink>
        </div>
      </Container>
    </Section>
  );
}

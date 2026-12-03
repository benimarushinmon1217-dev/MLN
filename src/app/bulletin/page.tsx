import { BulletinFeed } from "@/components/bulletin/bulletin-feed";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

export const revalidate = 60;

export async function generateMetadata() {
  const content = await getPublicContentSource().getBulletinPage();

  return createPageMetadata({
    title: content.title,
    description: content.description,
    pathname: "/bulletin",
  });
}

export default async function BulletinPage() {
  const contentSource = getPublicContentSource();
  const [content, bulletins] = await Promise.all([
    contentSource.getBulletinPage(),
    contentSource.getBulletins(),
  ]);
  const showDemoNotice =
    bulletins.length > 0 && bulletins.every((entry) => entry.isDemo);

  return (
    <>
      <PageHero
        className="page-hero--bulletin"
        description={content.description}
        eyebrow={content.eyebrow}
        title={content.title}
      />
      <Section className="content-page-section">
        <Container>
          {showDemoNotice ? <div className="products-page__notice">{content.notice}</div> : null}
          <BulletinFeed entries={bulletins} />
        </Container>
      </Section>
    </>
  );
}

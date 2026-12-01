import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

type BulletinDetailPageProps = {
  params: Promise<{ slug: string }>;
};

async function findEntry(slug: string) {
  const bulletins = await getPublicContentSource().getBulletins();
  return bulletins.find((entry) => entry.slug === slug);
}

export async function generateStaticParams() {
  const bulletins = await getPublicContentSource().getBulletins();
  return bulletins.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: BulletinDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = await findEntry(slug);

  return entry
    ? createPageMetadata({
        title: entry.title,
        description: entry.shortDescription,
        pathname: `/bulletin/${entry.slug}`,
        noIndex: entry.isDemo,
        openGraphType: "article",
      })
    : {};
}

export default async function BulletinDetailPage({ params }: BulletinDetailPageProps) {
  const { slug } = await params;
  const entry = await findEntry(slug);

  if (!entry) {
    notFound();
  }

  return (
    <>
      <PageHero
        description={entry.shortDescription}
        eyebrow={`${entry.category} · ${entry.publicationDate}`}
        title={entry.title}
      />
      <Section className="content-page-section">
        <Container className="bulletin-detail">
          <div className="products-page__notice">
            SAMPLE / DEMO ENTRY — This is not a real MLN public announcement or event.
          </div>
          {entry.featured ? <p className="bulletin-card__featured">Featured sample</p> : null}
          <p>{entry.shortDescription}</p>
          <div className="detail-actions">
            <ButtonLink href="/bulletin" variant="secondary">
              Back to Bulletin Board
            </ButtonLink>
          </div>
        </Container>
      </Section>
    </>
  );
}

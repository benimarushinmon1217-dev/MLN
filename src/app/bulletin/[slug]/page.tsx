import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

export const revalidate = 60;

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
        className="page-hero--bulletin-detail"
        description={entry.shortDescription}
        eyebrow={`${entry.category} · ${entry.publicationDate}`}
        title={entry.title}
      />
      <Section className="content-page-section">
        <Container className="bulletin-detail">
          {entry.isDemo ? (
            <div className="products-page__notice">
              SAMPLE / DEMO ENTRY — This is not a real MLN public announcement or event.
            </div>
          ) : null}
          <div className="bulletin-detail__layout">
            {entry.image ? (
              <div className="bulletin-detail__image">
                <Image
                  alt={entry.image.alt}
                  className="bulletin-detail__image-content"
                  fill
                  sizes="(max-width: 56rem) calc(100vw - 3rem), 48rem"
                  unoptimized={entry.image.src.startsWith("/api/media/")}
                  src={entry.image.src}
                />
              </div>
            ) : (
              <div
                aria-label="Bulletin image placeholder; no official image has been supplied"
                className="bulletin-detail__image bulletin-detail__image--placeholder"
                role="img"
              >
                Official bulletin imagery pending
              </div>
            )}
            <div className="bulletin-detail__content">
              {entry.featured ? (
                <p className="bulletin-card__featured">Featured {entry.isDemo ? "sample" : "post"}</p>
              ) : null}
              <p className="content-label">Summary</p>
              <p>{entry.shortDescription}</p>
              {entry.body?.split(/\n\s*\n/).map((paragraph, index) => <p key={`${entry.slug}-body-${index}`}>{paragraph}</p>)}
              <div className="detail-actions">
                <ButtonLink href="/bulletin" variant="secondary">
                  Back to Bulletin Board
                </ButtonLink>
              </div>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

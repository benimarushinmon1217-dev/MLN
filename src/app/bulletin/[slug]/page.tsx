import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button-link";
import { ApprovedBody } from "@/components/content/approved-body";
import { JsonLd } from "@/components/content/json-ld";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { getPublicContentSource, getPublicResources } from "@/lib/content-source";
import { createPageMetadata, getPublicSiteUrl, isPublicIndexDisabled } from "@/lib/metadata";
import { PageTransition } from "@/components/layout/page-transition";
import { detailParams } from "@/lib/publication";
import { ShareActions } from "@/components/silva/share-actions";
import { breadcrumbs } from "@/lib/structured-data";

type BulletinDetailPageProps = {
  params: Promise<{ slug: string }>;
};

function findEntry(slug: string) {
  const bulletins = getPublicContentSource().getBulletins();
  return bulletins.find((entry) => entry.slug === slug);
}

export function generateStaticParams() {
  const bulletins = getPublicContentSource().getBulletins();
  return detailParams(bulletins.map(({ slug }) => slug));
}

export async function generateMetadata({
  params,
}: BulletinDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = findEntry(slug);

  return entry
    ? createPageMetadata({
        title: entry.title,
        description: entry.shortDescription,
        pathname: `/bulletin/${entry.slug}`,
        noIndex: entry.isDemo,
        openGraphType: "article",
        publishedTime: entry.publicationDate,
        seo: entry.seo,
      })
    : {};
}

export default async function BulletinDetailPage({ params }: BulletinDetailPageProps) {
  const { slug } = await params;
  const entry = findEntry(slug);

  if (!entry) {
    notFound();
  }
  const siteUrl = getPublicSiteUrl();
  const relatedResources = getPublicResources().filter((item) => entry.resourceIds?.includes(item.id));
  const relatedProducts = getPublicContentSource().getProducts().filter((item) => entry.productIds?.includes(item.slug));
  const relatedAnnouncements = getPublicContentSource().getBulletins().filter((item) => item.slug !== slug &&
    item.category === entry.category && item.isDemo === entry.isDemo).slice(0, 3);

  return (
    <PageTransition>
    <>
      {siteUrl && !entry.isDemo && !entry.seo?.noIndex && !isPublicIndexDisabled() ? <JsonLd value={{
        "@context": "https://schema.org", "@type": "Article", headline: entry.title,
        description: entry.shortDescription, datePublished: entry.publicationDate,
        url: new URL(`/bulletin/${entry.slug}/`, siteUrl).href,
        publisher: { "@id": new URL("#organization", siteUrl).href },
        ...(entry.image ? { image: new URL(entry.image.src, siteUrl).href } : {}),
      }} /> : null}
      {siteUrl && !entry.isDemo && !entry.seo?.noIndex && !isPublicIndexDisabled()
        ? <JsonLd value={breadcrumbs(siteUrl, { name: "Bulletin Board", path: "/bulletin/" }, entry.title)} /> : null}
      <PageHero
        description={entry.shortDescription}
        eyebrow={`${entry.category} · ${entry.publicationDate}`}
        title={entry.title}
        kinetic={{ variant: "editorial", intensity: "low", density: "sparse", placement: "right" }}
      />
      <Section className="content-page-section" kinetic={{ variant: "editorial", intensity: "low", density: "sparse", placement: "left" }}>
        <Container className="bulletin-detail">
          <div className="silva-actions bulletin-detail__back">
            <Link href="/bulletin/" prefetch={false}>← Back to Bulletin Board</Link>
          </div>
          {entry.isDemo ? (
            <div className="products-page__notice">
              SAMPLE / DEMO ENTRY — This is not a real MLN public announcement or event.
            </div>
          ) : null}
          <div className="bulletin-detail__layout">
            {entry.image ? (
              <div
                className="bulletin-detail__image"
                style={{ position: "relative", width: "100%", aspectRatio: "16 / 10", maxHeight: "42rem", overflow: "hidden" }}
              >
                <Image
                  alt={entry.image.alt}
                  className="bulletin-detail__image-content"
                  fill
                  sizes="(max-width: 56rem) calc(100vw - 3rem), 48rem"
                  src={entry.image.src}
                  style={{ objectFit: "contain" }}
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
              <p><time dateTime={entry.publicationDate}>{entry.publicationDate}</time></p>
              <p>{entry.shortDescription}</p>
              <ApprovedBody body={entry.body} markdown={entry.bodyFormat === "markdown"} />
              {relatedProducts.length || relatedResources.length ? (
                <section aria-labelledby="bulletin-related-heading">
                  <h2 id="bulletin-related-heading">Related information</h2>
                  <ul>
                    {relatedProducts.map((item) => <li key={item.slug}><a href={`/products/${item.slug}/`}>{item.name}</a></li>)}
                    {relatedResources.map((item) => <li key={item.id}><a href={`/resources/${item.routeSlug ?? item.id}/`}>{item.title}</a></li>)}
                  </ul>
                </section>
              ) : null}
              {relatedAnnouncements.length > 0 && <section aria-labelledby="bulletin-more-heading" className="silva-content">
                <h2 id="bulletin-more-heading">Related announcements</h2>
                <ul className="silva-list">{relatedAnnouncements.map((item) => <li key={item.slug}><a href={`/bulletin/${item.slug}/`}>{item.title}</a></li>)}</ul>
              </section>}
              <div className="detail-actions">
                <ButtonLink href="/bulletin" transitionTypes={["nav-back"]} variant="secondary">
                  Back to Bulletin Board
                </ButtonLink>
                {!entry.isDemo && <ShareActions title={entry.title} path={`/bulletin/${entry.slug}/`} />}
              </div>
            </div>
          </div>
        </Container>
      </Section>
    </>
    </PageTransition>
  );
}

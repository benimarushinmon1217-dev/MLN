import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilvaPage } from "@/components/silva/page-frame";
import { PrintAction } from "@/components/silva/print-action";
import { ShareActions } from "@/components/silva/share-actions";
import { getPublicContentSource, getPublicResources, getVerifiedChannels } from "@/lib/content-source";
import { createPageMetadata, getPublicSiteUrl } from "@/lib/metadata";
import { channelHref, detailParams } from "@/lib/publication";
import { printableSections, resourceFormat, resourceHref, resourceSize } from "@/lib/resources";

type Props = { params: Promise<{ slug: string }> };

function findResource(slug: string) {
  return getPublicResources().find((resource) => (resource.routeSlug ?? resource.id) === slug);
}

export function generateStaticParams() {
  return detailParams(getPublicResources().map((resource) => resource.routeSlug ?? resource.id));
}

export async function generateMetadata({ params }: Props) {
  const resource = findResource((await params).slug);
  return resource ? createPageMetadata({ title: resource.title, description: resource.description,
    pathname: resourceHref(resource), seo: resource.seo }) : {};
}

export default async function ResourceDetail({ params }: Props) {
  const resource = findResource((await params).slug);
  if (!resource) notFound();
  const source = getPublicContentSource();
  const products = source.getProducts();
  const related = products.filter((product) => resource.productIds?.includes(product.slug));
  const sections = printableSections(resource, products, source.getAboutPage());
  const siteUrl = getPublicSiteUrl();
  const format = resourceFormat(resource);
  const channels = resource.kind === "file" ? [] : getVerifiedChannels();

  return <SilvaPage title={resource.title} description={resource.description} eyebrow={resource.category} productTab="resources"
    kinetic={{ variant: "constellation", intensity: "low", density: "sparse", placement: "right" }}
    contentKinetic={{ variant: "editorial", intensity: "low", density: "sparse", placement: "left" }}>
    <article className="silva-panel silva-printable">
      {sections.length > 0 && <div className="silva-print-brand">
        <Image src="/images/mln-mark-compact.webp" alt="" width={44} height={45} />
        <p className="silva-meta">Modern Life Network Incorporated</p>
      </div>}
      <dl className="silva-resource-facts">
        <div><dt>Format</dt><dd>{format}</dd></div>
        {resource.byteSize !== undefined && <div><dt>File size</dt><dd>{resourceSize(resource.byteSize)}</dd></div>}
        <div><dt>Revision</dt><dd>{resource.revision || "Revision unavailable"}</dd></div>
      </dl>
      {resource.kind === "file" && resource.downloadPath && <div className="silva-actions">
        {/[.](?:pdf|png|jpg|jpeg|webp|avif)$/i.test(resource.filename) && <a href={resource.downloadPath} target="_blank" rel="noopener noreferrer">Preview {format} (opens in a new tab)</a>}
        <a href={resource.downloadPath} download={resource.filename}>Download {format}</a>
      </div>}
      {sections.map((section) => <section className="silva-print-section" key={`${section.title}-${section.href ?? ""}`}>
        <h2>{section.title}</h2>
        {section.image && <Image src={section.image.src} alt={section.image.alt} width={220} height={220} className="silva-print-image" />}
        {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {section.facts && <dl>{section.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>}
        {section.href && <a className="silva-link" href={section.href}>{siteUrl ? new URL(section.href, siteUrl).href : "View in the showroom"}</a>}
      </section>)}
      {sections.length > 0 && <p>Contact MLN at <a className="silva-link" href="/contact/">{siteUrl ? new URL("/contact/", siteUrl).href : "the Contact page"}</a>.</p>}
      {channels.length > 0 && <ul>{channels.map((channel) => <li key={channel.id}><a className="silva-link" href={channelHref(channel)}>{channel.label}</a></li>)}</ul>}
      {related.length > 0 && <div className="silva-actions silva-screen-only" aria-label="Related products">{related.map((product) =>
        <a key={product.slug} href={`/products/${product.slug}/`}>{product.name}</a>)}</div>}
    </article>
    <div className="silva-actions silva-screen-only">
      <Link href="/resources/" prefetch={false}>All resources</Link>
      {resource.kind !== "file" && <PrintAction />}
      <ShareActions title={resource.title} path={resourceHref(resource)} />
    </div>
  </SilvaPage>;
}

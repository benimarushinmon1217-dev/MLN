import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import type { BulletinEntry } from "@/types/content";
import { toTitleCase } from "@/lib/typography";

type BulletinCardProps = {
  entry: BulletinEntry;
  isFirst?: boolean;
};

export function BulletinCard({ entry, isFirst = false }: BulletinCardProps) {
  const Title = isFirst ? "h2" : "h3";

  return (
    <article className={isFirst ? "bulletin-card bulletin-card--lead" : "bulletin-card"}>
      {entry.image ? (
        <div className="bulletin-card__image-wrapper">
          <Image
            alt={entry.image.alt}
            src={entry.image.src}
            fill
            sizes={isFirst ? "(max-width: 56rem) calc(100vw - 3rem), 48rem" : "(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem"}
            className="bulletin-card__image"
          />
        </div>
      ) : isFirst ? (
        <div className="bulletin-card__image-wrapper bulletin-card__image-wrapper--editorial" aria-label="Official bulletin imagery pending" role="img">
          <span aria-hidden="true">MLN</span>
          <small>Official bulletin imagery pending</small>
        </div>
      ) : (
        <div className="bulletin-card__image-wrapper bulletin-card__image-wrapper--placeholder" aria-label="Bulletin image placeholder; no official image has been supplied" role="img">
          <span>Official bulletin imagery pending</span>
        </div>
      )}
      <div className="bulletin-card__content">
        <div className="bulletin-card__meta">
          <span className="eyebrow">{entry.category}</span>
          <time dateTime={entry.publicationDate}>{entry.publicationDate}</time>
        </div>
        {entry.featured ? (
          <p className="bulletin-card__featured">Featured {entry.isDemo ? "sample" : "post"}</p>
        ) : null}
        <Title className="bulletin-card__title">{toTitleCase(entry.title)}</Title>
        <p className="bulletin-card__description">{entry.shortDescription}</p>
        {entry.isDemo ? (
          <span className="bulletin-card__demo-badge">Sample content</span>
        ) : null}
        <ButtonLink href={`/bulletin/${entry.slug}/`} variant="secondary" className="bulletin-card__cta" aria-label={`Read ${entry.title}`}>
          {entry.isDemo ? "View Sample" : "Read Announcement"}
        </ButtonLink>
      </div>
    </article>
  );
}

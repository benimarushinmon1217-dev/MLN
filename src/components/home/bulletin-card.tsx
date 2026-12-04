import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import type { BulletinEntry } from "@/types/content";

type BulletinCardProps = {
  entry: BulletinEntry;
};

export function BulletinCard({ entry }: BulletinCardProps) {
  return (
    <article className={`surface-card bulletin-card${entry.featured ? " bulletin-card--featured" : ""}`}>
      {entry.image ? (
        <div className="bulletin-card__image bulletin-card__image--media">
          <Image
            alt={entry.image.alt}
            className="bulletin-card__image-content"
            fill
            sizes="(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem"
            unoptimized={entry.image.src.startsWith("/api/media/")}
            src={entry.image.src}
          />
        </div>
      ) : (
        <div
          aria-label="Bulletin image placeholder; no official image has been supplied"
          className="bulletin-card__image bulletin-card__image--placeholder"
          role="img"
        >
          <span>Image pending</span>
        </div>
      )}
      <div className="bulletin-card__body">
        <div className="bulletin-card__meta">
          <span className="content-label">{entry.category}</span>
          <span className="bulletin-card__date">{entry.publicationDate}</span>
        </div>
        {entry.featured ? (
          <p className="bulletin-card__featured">
            Featured {entry.isDemo ? "sample" : "post"}
          </p>
        ) : null}
        <h3>{entry.title}</h3>
        <p>{entry.shortDescription}</p>
        {entry.isDemo ? <span className="bulletin-card__sample">SAMPLE CONTENT</span> : null}
        {entry.cta ? (
          <ButtonLink className="bulletin-card__cta" href={entry.cta.href} variant="secondary">
            {entry.cta.label}
          </ButtonLink>
        ) : null}
      </div>
    </article>
  );
}

import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import type { BulletinEntry } from "@/types/content";

type BulletinCardProps = {
  entry: BulletinEntry;
  isFirst?: boolean;
};

export function BulletinCard({ entry, isFirst = false }: BulletinCardProps) {
  return (
    <article className="bulletin-card">
      {entry.image ? (
        <div className="bulletin-card__image-wrapper" style={{ minHeight: isFirst ? "100%" : "14rem" }}>
          <Image alt={entry.image.alt} src={entry.image.src} fill sizes={isFirst ? "(max-width: 56rem) calc(100vw - 3rem), 48rem" : "(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem"} className="bulletin-card__image" />
        </div>
      ) : (
        <div className="bulletin-card__image-wrapper bulletin-card__image-wrapper--placeholder" aria-label="Bulletin image placeholder; no official image has been supplied" role="img" style={{ minHeight: isFirst ? "100%" : "14rem" }}>
          <span>Official bulletin imagery pending</span>
        </div>
      )}
      <div className="bulletin-card__content">
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: "0.375rem 1rem", width: "100%" }}>
          <span className="eyebrow" style={{ color: "var(--color-electric)" }}>{entry.category}</span>
          <span style={{ color: "var(--color-silver-500)", fontSize: "var(--text-xs)" }}>{entry.publicationDate}</span>
        </div>
        {entry.featured ? (
          <p className="bulletin-card__featured">Featured {entry.isDemo ? "sample" : "post"}</p>
        ) : null}
        <h3 className="bulletin-card__title" style={{ fontSize: isFirst ? "clamp(1.5rem, 2.5vw, 2rem)" : "1.25rem" }}>{entry.title}</h3>
        <p className="bulletin-card__description">{entry.shortDescription}</p>
        {entry.isDemo ? (
          <span className="bulletin-card__demo-badge">SAMPLE CONTENT</span>
        ) : null}
        {entry.cta ? (
          <ButtonLink href={entry.cta.href} variant="secondary" className="bulletin-card__cta">{entry.cta.label}</ButtonLink>
        ) : null}
      </div>
    </article>
  );
}
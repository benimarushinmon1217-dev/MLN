import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import type { BulletinEntry } from "@/types/content";

type BulletinCardProps = {
  entry: BulletinEntry;
  isFirst?: boolean;
};

export function BulletinCard({ entry, isFirst = false }: BulletinCardProps) {
  return (
    <article className="card">
      {entry.image ? (
        <div style={{ position: "relative", minHeight: isFirst ? "100%" : "14rem", overflow: "hidden" }}>
          <Image alt={entry.image.alt} src={entry.image.src} fill sizes={isFirst ? "(max-width: 56rem) calc(100vw - 3rem), 48rem" : "(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem"} style={{ objectFit: "cover" }} />
        </div>
      ) : (
        <div aria-label="Bulletin image placeholder; no official image has been supplied" style={{ position: "relative", minHeight: isFirst ? "100%" : "14rem", overflow: "hidden", background: "var(--color-silver-900)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-silver-600)", fontSize: "var(--text-sm)" }} role="img">
          <span>Image pending</span>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "clamp(1.25rem, 2vw, 1.75rem)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: "0.375rem 1rem", width: "100%" }}>
          <span className="eyebrow" style={{ color: "var(--color-electric)" }}>{entry.category}</span>
          <span style={{ color: "var(--color-silver-500)", fontSize: "var(--text-xs)" }}>{entry.publicationDate}</span>
        </div>
        {entry.featured ? (
          <p style={{ margin: "0.5rem 0 0.75rem", color: "var(--color-gold)", fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase" }}>Featured {entry.isDemo ? "sample" : "post"}</p>
        ) : null}
        <h3 style={{ margin: "0.375rem 0 0.625rem", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: isFirst ? "clamp(1.5rem, 2.5vw, 2rem)" : "1.25rem", letterSpacing: "-0.025em", lineHeight: 1.3 }}>{entry.title}</h3>
        <p style={{ marginTop: "0.625rem", color: "var(--color-silver-400)", fontSize: "var(--text-sm)", lineHeight: 1.7 }}>{entry.shortDescription}</p>
        {entry.isDemo ? <span style={{ display: "inline-block", marginTop: "0.875rem", border: "1px solid var(--color-silver-700)", borderRadius: "var(--radius-full)", background: "var(--color-silver-900)", padding: "0.25rem 0.5rem", color: "var(--color-silver-500)", fontSize: "var(--text-xs)", fontWeight: 700, letterSpacing: "0.08em" }}>SAMPLE CONTENT</span> : null}
        {entry.cta ? (
          <ButtonLink href={entry.cta.href} variant="secondary" style={{ marginTop: "auto", paddingTop: "1rem" }}>{entry.cta.label}</ButtonLink>
        ) : null}
      </div>
    </article>
  );
}
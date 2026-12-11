import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import type { Product } from "@/types/content";

type ProductCardProps = {
  product: Product;
};

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="card">
      {product.image ? (
        <div style={{ position: "relative", minHeight: "18rem", overflow: "hidden", background: "var(--color-silver-900)" }}>
          <Image alt={product.image.alt} src={product.image.src} fill sizes="(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem" style={{ objectFit: "cover" }} />
        </div>
      ) : (
        <div aria-label="Product image placeholder; official product imagery has not been supplied" style={{ position: "relative", minHeight: "18rem", overflow: "hidden", background: "var(--color-silver-900)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-silver-600)", fontSize: "var(--text-sm)" }} role="img">
          <span>Official product image pending</span>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", padding: "clamp(1.5rem, 3vw, 2.5rem)" }}>
        {product.spotlight ? <p style={{ display: "inline-flex", margin: "0 0 0.5rem", borderRadius: "var(--radius-full)", background: "rgb(243 180 87 / 15%)", padding: "0.25rem 0.625rem", color: "var(--color-gold)", fontSize: "var(--text-xs)", fontWeight: 750 }}>Spotlight product</p> : null}
        <p className="eyebrow" style={{ color: "var(--color-electric)" }}>{product.category}</p>
        <h3 style={{ margin: "0.375rem 0 0.75rem", color: "var(--color-white)", fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem, 2.5vw, 2.25rem)", letterSpacing: "-0.04em", lineHeight: 1.15 }}>{product.name}</h3>
        <p style={{ marginTop: "0.75rem", color: "var(--color-silver-400)", fontSize: "var(--text-base)", lineHeight: 1.7 }}>{product.shortDescription}</p>
        {product.cta ? (
          <ButtonLink href={product.cta.href} variant="secondary" style={{ marginTop: "var(--space-lg)", alignSelf: "flex-start" }}>{product.cta.label}</ButtonLink>
        ) : (
          <p style={{ marginTop: "var(--space-lg)", color: "var(--color-silver-500)", fontSize: "var(--text-sm)" }}>More information will be added when approved.</p>
        )}
      </div>
    </article>
  );
}
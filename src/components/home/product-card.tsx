import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import type { Product } from "@/types/content";

type ProductCardProps = {
  product: Product;
  priority?: boolean;
};

export function ProductCard({ product, priority = false }: ProductCardProps) {
  return (
    <article className="product-card">
      {product.image ? (
        <div className="product-card__image-wrapper">
          <Image alt={product.image.alt} src={product.image.src} fill loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : undefined}
              sizes="(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem" className="product-card__image" />
        </div>
      ) : (
        <div className="product-card__image-wrapper product-card__image-wrapper--placeholder" aria-label="Product image placeholder; official product imagery has not been supplied" role="img">
          <span>Official product image pending</span>
        </div>
      )}
      <div className="product-card__content">
        {product.spotlight ? (
          <p className="product-card__badge">Spotlight product</p>
        ) : null}
        <p className="eyebrow" style={{ color: "var(--color-electric)" }}>{product.category}</p>
        <h3 className="product-card__title">{product.name}</h3>
        <p className="product-card__description">{product.shortDescription}</p>
        {product.cta ? (
          <ButtonLink href={product.cta.href} variant="secondary" className="product-card__cta">{product.cta.label}</ButtonLink>
        ) : (
          <p className="product-card__notice">More information will be added when approved.</p>
        )}
      </div>
    </article>
  );
}
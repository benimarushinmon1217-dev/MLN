import { ApprovedImage } from "@/components/content/approved-image";
import { ButtonLink } from "@/components/ui/button-link";
import type { Product } from "@/types/content";

type ProductCardProps = {
  product: Product;
  priority?: boolean;
};

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const variants = product.variants ?? [];

  return (
    <article className="product-card">
      {product.image ? (
        <div className="product-card__image-wrapper">
          <ApprovedImage
            alt={product.image.alt}
            src={product.image.src}
            fill
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            sizes="(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem"
            className="product-card__image"
          />
        </div>
      ) : (
        <div className="product-card__image-wrapper product-card__image-wrapper--placeholder" aria-label={`${product.name}. Product imagery pending.`} role="img">
          <span className="product-card__placeholder-name">{product.name}</span>
          <span className="product-card__placeholder-meta">{product.category}</span>
          <span className="product-card__placeholder-note">Standalone product photo not supplied</span>
        </div>
      )}
      <div className="product-card__content">
        {product.spotlight ? <p className="product-card__badge">Spotlight product</p> : null}
        <p className="eyebrow" style={{ color: "var(--color-electric)" }}>{product.category}</p>
        <h3 className="product-card__title">{product.name}</h3>
        <p className="product-card__description">{product.shortDescription}</p>
        {product.priceLabel ? <p className="product-card__price">{product.priceLabel}</p> : null}
        {variants.length > 0 ? (
          <ul className="product-card__variants" aria-label={product.variantLabel ?? "Product variants"}>
            {variants.map((variant) => <li key={variant.id}>{variant.name}</li>)}
          </ul>
        ) : null}
        {product.cta ? (
          <ButtonLink href={product.cta.href} variant="secondary" className="product-card__cta">{product.cta.label}</ButtonLink>
        ) : (
          <p className="product-card__notice">More information will be added when approved.</p>
        )}
      </div>
    </article>
  );
}

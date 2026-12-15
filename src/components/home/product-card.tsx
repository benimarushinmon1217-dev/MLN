import { ApprovedImage } from "@/components/content/approved-image";
import { ButtonLink } from "@/components/ui/button-link";
import type { Product } from "@/types/content";
import { toTitleCase } from "@/lib/typography";

type ProductCardProps = {
  product: Product;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
};

export function ProductCard({ product, priority = false, headingLevel = "h3" }: ProductCardProps) {
  const variants = product.variants ?? [];
  const Heading = headingLevel;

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
        <div className="product-card__image-wrapper product-card__image-wrapper--placeholder" aria-label={product.name + ". Product imagery pending."} role="img">
          <span className="product-card__placeholder-name">{product.name}</span>
          <span className="product-card__placeholder-meta">{product.category}</span>
          <span className="product-card__placeholder-note">Standalone product photo not supplied</span>
        </div>
      )}
      <div className="product-card__content">
        <p className={product.spotlight ? "product-card__badge" : "product-card__badge product-card__badge--placeholder"} aria-hidden={!product.spotlight}>
          {product.spotlight ? "Spotlight product" : "\u00a0"}
        </p>
        <p className="eyebrow product-card__category">{product.category}</p>
        <Heading className="product-card__title">{toTitleCase(product.name)}</Heading>
        <p className="product-card__description">{product.shortDescription}</p>
        <div className="product-card__commercial">
          {product.priceLabel ? <p className="product-card__price">{product.priceLabel}</p> : null}
          {variants.length > 0 ? (
            <ul className="product-card__variants" aria-label={product.variantLabel ?? "Product variants"}>
              {variants.map((variant) => <li key={variant.id}>{variant.name}</li>)}
            </ul>
          ) : null}
        </div>
        <div className="product-card__actions">
          <ButtonLink href={`/products/${product.slug}/`} variant="secondary" className="product-card__cta">
            View Product Information
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}

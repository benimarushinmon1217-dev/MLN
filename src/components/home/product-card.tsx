import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import type { Product } from "@/types/content";

type ProductCardProps = {
  product: Product;
};

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="surface-card product-card">
      {product.image ? (
        <div className="product-card__image">
          <Image
            alt={product.image.alt}
            className="product-card__image-content"
            fill
            sizes="(max-width: 40rem) calc(100vw - 2.5rem), (max-width: 56rem) calc(100vw - 5rem), (max-width: 72rem) calc((100vw - 5rem) / 2), 24rem"
            unoptimized={product.image.src.startsWith("/api/media/")}
            src={product.image.src}
          />
        </div>
      ) : (
        <div
          aria-label="Product image placeholder; official product imagery has not been supplied"
          className="product-card__image product-card__image--placeholder"
          role="img"
        >
          <span>Official product image pending</span>
        </div>
      )}
      <div className="product-card__body">
        {product.spotlight ? <p className="product-card__spotlight">Spotlight product</p> : null}
        <p className="content-label">{product.category}</p>
        <h3>{product.name}</h3>
        <p className="product-card__description">{product.shortDescription}</p>
        {product.cta ? (
          <ButtonLink className="product-card__cta" href={product.cta.href} variant="secondary">
            {product.cta.label}
          </ButtonLink>
        ) : (
          <p className="product-card__pending">More information will be added when approved.</p>
        )}
      </div>
    </article>
  );
}

import Image, { type ImageProps } from "next/image";

const mobileArtwork = new Map([
  ["/images/voltshield-front-face-hd.webp", "/images/voltshield-front-face-mobile.webp"],
  ["/images/voltshield-product-cutout.webp", "/images/voltshield-product-cutout-mobile.webp"],
  ["/images/cardiovolt-product-cutout.webp", "/images/cardiovolt-product-cutout-mobile.webp"],
  ["/images/home-audience.webp", "/images/home-audience-mobile.webp"],
  ["/images/business-audience.webp", "/images/business-audience-mobile.webp"],
  ["/images/facility-audience.webp", "/images/facility-audience-mobile.webp"],
  ["/images/office-location.webp", "/images/office-location-mobile.webp"],
]);
const mobileAvifArtwork = new Set([
  "/images/voltshield-front-face-mobile.webp",
  "/images/voltshield-product-cutout-mobile.webp",
  "/images/cardiovolt-product-cutout-mobile.webp",
  "/images/home-audience-mobile.webp",
  "/images/business-audience-mobile.webp",
  "/images/facility-audience-mobile.webp",
  "/images/office-location-mobile.webp",
]);

const compactDesktopArtwork = new Set([
  "/images/home-audience-mobile.webp",
  "/images/business-audience-mobile.webp",
  "/images/facility-audience-mobile.webp",
]);
export function ApprovedImage(props: ImageProps) {
  const src = props.src;
  const mobileSource = typeof src === "string" ? mobileArtwork.get(src) ??
    (/^\/media\/[a-f0-9]{64}\.webp$/.test(src) ? src.replace(/\.webp$/, "-sm.webp") : undefined) : undefined;
  if (!mobileSource) return <Image {...props} alt={props.alt} />;

  return (
    <picture>
      {mobileAvifArtwork.has(mobileSource) ? (
        <source type="image/avif" media="(max-width: 42rem)" srcSet={mobileSource.replace(/\.webp$/, ".avif")} />
      ) : null}
      {compactDesktopArtwork.has(mobileSource) ? (
        <source type="image/avif" media="(min-width: 43rem) and (max-resolution: 1dppx)" srcSet={mobileSource.replace(/\.webp$/, ".avif")} />
      ) : null}
      <source media="(max-width: 42rem)" srcSet={mobileSource} />
      <Image {...props} alt={props.alt} />
    </picture>
  );
}

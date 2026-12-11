import { preload } from "react-dom";

const poster = "/images/office-location-poster.webp";

export function PromoVideo() {
  preload(poster, { as: "image", fetchPriority: "high" });

  return (
    <video
      aria-label="Modern Life Network company promotional video"
      controls
      loop
      playsInline
      preload="none"
      poster={poster}
    >
      <source src="/videos/mln-company-promo.mp4" type="video/mp4" />
      Your browser does not support the video element.
    </video>
  );
}

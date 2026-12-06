export function PromoVideo() {
  return (
    <video
      aria-label="Modern Life Network company promotional video"
      controls
      loop
      playsInline
      preload="none"
      poster="/images/office-location-poster.webp"
    >
      <source src="/videos/mln-company-promo.mp4" type="video/mp4" />
      Your browser does not support the video element.
    </video>
  );
}

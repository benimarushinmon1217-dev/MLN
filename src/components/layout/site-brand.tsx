import Image from "next/image";

export function SiteBrand() {
  return (
    <a href="/" className="site-brand">
      <span className="site-brand__logo">
        <Image
          alt=""
          priority
          width={512}
          height={527}
          src="/images/mln-mark-transparent.webp"
        />
      </span>
      <span className="site-brand__wordmark">
        <span className="site-brand__name">
          <span className="site-brand__name-line">Modern Life Network</span>
          <span className="site-brand__name-line">Incorporated</span>
        </span>
        <span className="site-brand__tagline">We make LIFE easier</span>
      </span>
    </a>
  );
}
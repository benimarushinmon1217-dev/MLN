import Image from "next/image";
import Link from "next/link";

export function SiteBrand() {
  return (
    <Link aria-label="Modern Life Network Incorporated home" className="site-brand" href="/">
      <span className="site-brand__logo">
        <Image alt="" fill priority sizes="(max-width: 40rem) 3.5rem, 4.5rem" src="/images/mln-logo.jpg" />
      </span>
      <span className="site-brand__text">
        <span className="site-brand__name">Modern Life Network Incorporated</span>
        <span className="site-brand__tagline">We make LIFE easier</span>
      </span>
    </Link>
  );
}

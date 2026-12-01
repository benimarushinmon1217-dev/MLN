import Link from "next/link";

export function SiteBrand() {
  return (
    <Link aria-label="Modern Life Network Incorporated home" className="site-brand" href="/">
      <span aria-label="Official logo asset pending" className="site-brand__logo-placeholder">
        Official logo
        <br />
        asset pending
      </span>
      <span className="site-brand__text">
        <span className="site-brand__name">Modern Life Network Incorporated</span>
        <span className="site-brand__tagline">We make LIFE easier</span>
      </span>
    </Link>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";

export function SiteBrand() {
  return (
    <Link
      href="/"
      className="site-brand"
      transitionTypes={["nav-back"]}
      onNavigate={(event) => {
        if (window.location.pathname !== "/") return;

        event.preventDefault();
        if (window.scrollY === 0) return;

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
      }}
    >
      <span className="site-brand__logo">
        <Image
          alt=""
          priority
          width={160}
          height={164}
          src="/images/mln-mark-compact.webp"
        />
      </span>
      <span className="site-brand__wordmark">
        <span className="site-brand__name">
          <span className="site-brand__name-line">Modern Life Network</span>
          <span className="site-brand__name-line">Incorporated</span>
        </span>
        <span className="site-brand__tagline">We make LIFE easier</span>
      </span>
    </Link>
  );
}

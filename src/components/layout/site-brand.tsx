import Image from "next/image";
import Link from "next/link";

export function SiteBrand() {
  return (
    <Link aria-label="Modern Life Network Incorporated home" href="/" style={{ display: "inline-flex", alignItems: "center", gap: "0.875rem", textDecoration: "none" }}>
      <span style={{ display: "block", width: "3.5rem", minWidth: "3.5rem", height: "2.5rem", overflow: "hidden", borderRadius: "0.5rem", background: "var(--color-ink-light)" }}>
        <Image alt="" fill priority sizes="3.5rem" src="/images/mln-mark-transparent.png" />
      </span>
      <span style={{ display: "grid", minWidth: 0, lineHeight: 1.3 }}>
        <span style={{ color: "var(--color-white)", fontSize: "var(--text-sm)", fontWeight: 700, letterSpacing: "0.01em" }}>Modern Life Network Incorporated</span>
        <span style={{ marginTop: "0.125rem", color: "var(--color-silver-400)", fontSize: "var(--text-xs)", letterSpacing: "0.02em" }}>We make LIFE easier</span>
      </span>
    </Link>
  );
}
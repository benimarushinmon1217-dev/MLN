import Link from "next/link";
import { Container } from "@/components/ui/container";
import { getPublicContentSource } from "@/lib/content-source";

export function SiteFooter() {
  const navigation = getPublicContentSource().getNavigation();

  return (
    <footer id="contact" style={{ borderTop: "1px solid rgb(130 196 255 / 12%)", background: "var(--color-ink)", paddingBlock: "clamp(3.5rem, 6vw, 5rem) 1.5rem" }}>
      <Container>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "3rem", paddingBottom: "2rem" }}>
          <div style={{ maxWidth: "28rem" }}>
            <p style={{ margin: 0, color: "var(--color-white)", fontWeight: 700, fontSize: "var(--text-base)" }}>Modern Life Network Incorporated</p>
            <p style={{ margin: "0.35rem 0 0", color: "var(--color-silver-400)", fontSize: "var(--text-sm)" }}>We make LIFE easier</p>
            <p style={{ margin: "0.35rem 0 0", color: "var(--color-silver-500)", fontSize: "var(--text-sm)" }}>2nd Floor, K Point, Pilahan, Sabang, Lipa City, Batangas, Philippines</p>
          </div>
          <nav aria-label="Footer navigation" style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "0.75rem 1.25rem" }}>
            {navigation.map((item) => (
              <Link href={item.href} key={item.href} style={{ color: "var(--color-silver-300)", fontSize: "var(--text-sm)", textDecoration: "none" }}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", borderTop: "1px solid rgb(130 196 255 / 16%)", paddingTop: "1rem", color: "var(--color-silver-500)", fontSize: "var(--text-xs)" }}>
          <span>Modern Life Network Incorporated</span>
          <span>Public website</span>
        </div>
      </Container>
    </footer>
  );
}
import { getPublicContentSource } from "@/lib/content-source";
import { MobileNavigation } from "./mobile-navigation";
import { SiteBrand } from "./site-brand";
import { SiteNavigationLinks } from "./site-navigation-links";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  const navigation = getPublicContentSource().getNavigation();

  return (
    <header className="glass" style={{ position: "sticky", top: 0, zIndex: 30, borderBottom: "1px solid rgb(130 196 255 / 12%)" }}>
      <div className="container-wide" style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", alignItems: "center", gap: "clamp(1rem, 1.8vw, 1.75rem)", minHeight: "4.5rem" }}>
        <SiteBrand />
        <nav aria-label="Primary navigation" style={{ justifySelf: "center" }}>
          <SiteNavigationLinks className="desktop-navigation__links" items={navigation} />
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: "clamp(0.5rem, 1vw, 1rem)" }}>
          <ThemeToggle />
          <MobileNavigation navigation={navigation} />
        </div>
      </div>
    </header>
  );
}
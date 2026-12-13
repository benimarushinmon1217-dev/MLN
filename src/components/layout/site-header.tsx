import { getPublicContentSource } from "@/lib/content-source";
import { MobileNavigation } from "./mobile-navigation";
import { MotionToggle } from "./motion-toggle";
import { SiteBrand } from "./site-brand";
import { SiteNavigationLinks } from "./site-navigation-links";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  const navigation = getPublicContentSource().getNavigation();

  return (
    <header className="site-header" style={{ viewTransitionName: "site-header" }}>
      <div className="container-wide site-header__inner">
        <SiteBrand />
        <nav className="site-navigation" aria-label="Primary navigation">
          <SiteNavigationLinks items={navigation} />
        </nav>
        <div className="site-header__actions">
          <a href="/search/" className="silva-search-link" aria-label="Search the showroom">
            <span className="silva-search-icon" aria-hidden="true" />
          </a>
          <ThemeToggle />
          <MotionToggle />
          <MobileNavigation navigation={navigation} />
        </div>
      </div>
    </header>
  );
}

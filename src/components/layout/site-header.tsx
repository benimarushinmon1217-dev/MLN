import { getPublicContentSource } from "@/lib/content-source";
import { MobileNavigation } from "./mobile-navigation";
import { SiteBrand } from "./site-brand";
import { SiteNavigationLinks } from "./site-navigation-links";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  const navigation = getPublicContentSource().getNavigation();

  return (
    <header className="site-header">
      <div className="page-container site-header__inner">
        <SiteBrand />
        <nav aria-label="Primary navigation" className="desktop-navigation">
          <SiteNavigationLinks className="desktop-navigation__links" items={navigation} />
        </nav>
        <div className="site-header__utility">
          <ThemeToggle />
          <MobileNavigation navigation={navigation} />
        </div>
      </div>
    </header>
  );
}
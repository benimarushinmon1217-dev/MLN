import { getPublicContentSource } from "@/lib/content-source";
import { MobileNavigation } from "./mobile-navigation";
import { SiteBrand } from "./site-brand";
import { SiteNavigationLinks } from "./site-navigation-links";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  const navigation = getPublicContentSource().getNavigation();

  return (
    <header className="site-header">
      <div className="container-wide site-header__inner">
        <SiteBrand />
        <nav className="site-navigation" aria-label="Primary navigation">
          <SiteNavigationLinks items={navigation} />
        </nav>
        <div className="site-header__actions">
          <ThemeToggle />
          <MobileNavigation navigation={navigation} />
        </div>
      </div>
    </header>
  );
}
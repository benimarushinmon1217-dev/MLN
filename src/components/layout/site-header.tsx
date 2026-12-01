import Link from "next/link";
import { getMemberEntryDestinations, siteNavigation } from "@/lib/site";
import { MemberEntryActions } from "./member-entry-actions";
import { MobileNavigation } from "./mobile-navigation";
import { SiteBrand } from "./site-brand";

export function SiteHeader() {
  const destinations = getMemberEntryDestinations();

  return (
    <header className="site-header">
      <div className="page-container site-header__inner">
        <SiteBrand />
        <nav aria-label="Primary navigation" className="desktop-navigation">
          <ul>
            {siteNavigation.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-header__member-actions">
          <MemberEntryActions destinations={destinations} />
        </div>
        <MobileNavigation destinations={destinations} />
      </div>
    </header>
  );
}

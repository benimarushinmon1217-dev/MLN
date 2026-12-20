"use client";

import { useRef } from "react";
import type { SiteNavigationItem } from "@/types/content";
import { SiteNavigationLinks } from "./site-navigation-links";

type MobileNavigationProps = {
  navigation: readonly SiteNavigationItem[];
};

export function MobileNavigation({ navigation }: MobileNavigationProps) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const toggleRef = useRef<HTMLElement>(null);

  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false;
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape" && menuRef.current?.open) {
      closeMenu();
      toggleRef.current?.focus();
    }
  };

  return (
    <details className="mobile-navigation" onKeyDown={handleKeyDown} ref={menuRef}>
      <summary
        className="mobile-navigation__toggle"
        aria-controls="mobile-primary-navigation"
        aria-label="Navigation menu"
        ref={toggleRef}
      >
        <span aria-hidden="true" style={{ display: "grid", width: "1.125rem", gap: "0.2rem" }}>
          <span style={{ display: "block", height: "2px", borderRadius: "2px", background: "currentColor" }} />
          <span style={{ display: "block", height: "2px", borderRadius: "2px", background: "currentColor" }} />
          <span style={{ display: "block", height: "2px", borderRadius: "2px", background: "currentColor" }} />
        </span>
      </summary>
      <nav
        className="mobile-navigation__panel"
        aria-label="Mobile primary navigation"
        id="mobile-primary-navigation"
      >
        <SiteNavigationLinks
          className="mobile-navigation__links"
          items={navigation}
          onNavigate={closeMenu}
          linkClassName="mobile-navigation__link"
        />
      </nav>
    </details>
  );
}

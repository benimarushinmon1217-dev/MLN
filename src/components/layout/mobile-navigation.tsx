"use client";

import { useRef, useState } from "react";
import type { MemberEntryDestinations } from "@/lib/site";
import type { SiteNavigationItem } from "@/types/content";
import { MemberEntryActions } from "./member-entry-actions";
import { SiteNavigationLinks } from "./site-navigation-links";

type MobileNavigationProps = {
  destinations: MemberEntryDestinations;
  navigation: readonly SiteNavigationItem[];
};

export function MobileNavigation({ destinations, navigation }: MobileNavigationProps) {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="mobile-navigation"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          setIsOpen(false);
          toggleRef.current?.focus();
        }
      }}
    >
      <button
        aria-controls="mobile-primary-navigation"
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        className="mobile-navigation__toggle"
        onClick={() => setIsOpen((open) => !open)}
        ref={toggleRef}
        type="button"
      >
        <span aria-hidden="true" className={`menu-icon${isOpen ? " menu-icon--open" : ""}`}>
          <span />
          <span />
          <span />
        </span>
      </button>
      <nav
        aria-label="Mobile primary navigation"
        className="mobile-navigation__panel"
        hidden={!isOpen}
        id="mobile-primary-navigation"
      >
        <SiteNavigationLinks
          className="mobile-navigation__links"
          items={navigation}
          onNavigate={() => setIsOpen(false)}
        />
        <MemberEntryActions compact destinations={destinations} />
      </nav>
    </div>
  );
}

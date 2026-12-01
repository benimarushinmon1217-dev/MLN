"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { siteNavigation, type MemberEntryDestinations } from "@/lib/site";
import { MemberEntryActions } from "./member-entry-actions";

type MobileNavigationProps = {
  destinations: MemberEntryDestinations;
};

export function MobileNavigation({ destinations }: MobileNavigationProps) {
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
      {isOpen ? (
        <nav
          aria-label="Mobile primary navigation"
          className="mobile-navigation__panel"
          id="mobile-primary-navigation"
        >
          <ul className="mobile-navigation__links">
            {siteNavigation.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <MemberEntryActions compact destinations={destinations} />
        </nav>
      ) : null}
    </div>
  );
}

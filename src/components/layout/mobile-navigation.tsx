"use client";

import { useRef, useState } from "react";
import type { SiteNavigationItem } from "@/types/content";
import { SiteNavigationLinks } from "./site-navigation-links";

type MobileNavigationProps = {
  navigation: readonly SiteNavigationItem[];
};

export function MobileNavigation({ navigation }: MobileNavigationProps) {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const toggleStyle: React.CSSProperties = {
    display: "grid",
    width: "2.5rem",
    height: "2.5rem",
    minWidth: "2.5rem",
    placeItems: "center",
    border: "1px solid var(--color-silver-700)",
    borderRadius: "var(--radius-lg)",
    background: "var(--color-ink-light)",
    color: "var(--color-white)",
    cursor: "pointer",
    transition: "background-color var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast), transform var(--transition-fast)",
  };

  return (
    <div
      style={{ display: "none" }}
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
        onClick={() => setIsOpen((open) => !open)}
        ref={toggleRef}
        type="button"
        style={toggleStyle}
      >
        <span aria-hidden="true" style={{ display: "grid", width: "1.125rem", gap: "0.2rem" }}>
          <span style={{ display: "block", height: "2px", borderRadius: "2px", background: "currentColor", transition: "transform var(--transition-fast)", transform: isOpen ? "translateY(0.3rem) rotate(45deg)" : "none" }} />
          <span style={{ display: "block", height: "2px", borderRadius: "2px", background: "currentColor", transition: "opacity var(--transition-fast)", opacity: isOpen ? 0 : 1 }} />
          <span style={{ display: "block", height: "2px", borderRadius: "2px", background: "currentColor", transition: "transform var(--transition-fast)", transform: isOpen ? "translateY(-0.3rem) rotate(-45deg)" : "none" }} />
        </span>
      </button>
      <nav
        aria-label="Mobile primary navigation"
        id="mobile-primary-navigation"
        hidden={!isOpen}
        style={{
          position: "absolute",
          zIndex: 31,
          top: "calc(100% + 1px)",
          insetInline: 0,
          border: "1px solid var(--color-silver-800)",
          borderTop: 0,
          borderRadius: "0 0 var(--radius-xl) var(--radius-xl)",
          background: "var(--color-ink-light)",
          padding: "1rem 1.25rem 1.25rem",
          boxShadow: "var(--shadow-lg)",
          display: isOpen ? "block" : "none",
        }}
      >
        <SiteNavigationLinks
          items={navigation}
          onNavigate={() => setIsOpen(false)}
          linkClassName=""
        />
      </nav>
    </div>
  );
}
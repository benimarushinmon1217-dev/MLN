"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SiteNavigationItem } from "@/types/content";

type SiteNavigationLinksProps = {
  className?: string;
  items: readonly SiteNavigationItem[];
  linkClassName?: string;
  onNavigate?: () => void;
};

export function SiteNavigationLinks({
  className = "",
  items,
  linkClassName = "",
  onNavigate,
}: SiteNavigationLinksProps) {
  const pathname = usePathname();

  return (
    <ul style={{ display: "flex", flexWrap: "nowrap", justifyContent: "center", gap: "clamp(0.5rem, 0.9vw, 1rem)", margin: 0, padding: 0, listStyle: "none", ...(className ? {} : {}) }} className={className}>
      {items.map((item) => {
        const isCurrent =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(`${item.href}/`));

        return (
          <li key={item.href} style={{ display: "flex" }}>
            <Link
              aria-current={isCurrent ? "page" : undefined}
              className={linkClassName}
              href={item.href}
              onClick={onNavigate}
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                paddingBlock: "0.625rem",
                color: isCurrent ? "var(--color-electric)" : "var(--color-white)",
                fontSize: "var(--text-sm)",
                fontWeight: 600,
                textDecoration: "none",
                whiteSpace: "nowrap",
                transition: "color var(--transition-fast)",
              }}
            >
              {item.label}
              <span
                style={{
                  position: "absolute",
                  insetInline: 0,
                  bottom: "0.1875rem",
                  height: "2px",
                  transform: isCurrent ? "scaleX(1)" : "scaleX(0)",
                  transformOrigin: "left",
                  background: "var(--color-electric)",
                  content: '""',
                  transition: "transform var(--transition-fast)",
                }}
                aria-hidden="true"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
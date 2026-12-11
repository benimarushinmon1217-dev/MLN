"use client";

import { showroomHref } from "@/lib/showroom-href";
import { usePathname } from "next/navigation";
import type { SiteNavigationItem } from "@/types/content";

type SiteNavigationLinksProps = {
  className?: string;
  items: readonly SiteNavigationItem[];
  linkClassName?: string;
  onNavigate?: () => void;
};

export function SiteNavigationLinks({
  className = "desktop-navigation__links",
  items,
  linkClassName = "",
  onNavigate,
}: SiteNavigationLinksProps) {
  const pathname = usePathname();

  return (
    <ul className={className}>
      {items.map((item) => {
        const isCurrent =
          pathname.replace(/\/$/, "") === item.href.replace(/\/$/, "") ||
          (item.href !== "/" && pathname.startsWith(`${item.href}/`));

        return (
          <li key={item.href} style={{ flexShrink: 0 }}>
            <a
              aria-current={isCurrent ? "page" : undefined}
              className={linkClassName || "desktop-navigation__link"}
              href={showroomHref(item.href)}
              onClick={onNavigate}
            >
              {item.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
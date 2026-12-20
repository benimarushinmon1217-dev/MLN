"use client";

import { showroomHref } from "@/lib/showroom-href";
import { usePathname } from "next/navigation";
import Link from "next/link";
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
  const normalizedPathname = pathname.replace(/\/+$/, "") || "/";
  const currentIndex = Math.max(
    0,
    items.findIndex((item) => {
      const itemPath = item.href.replace(/\/+$/, "") || "/";
      return normalizedPathname === itemPath ||
        (itemPath !== "/" && normalizedPathname.startsWith(`${itemPath}/`));
    }),
  );

  return (
    <ul className={className}>
      {items.map((item) => {
        const isCurrent =
          normalizedPathname === (item.href.replace(/\/+$/, "") || "/") ||
          (item.href !== "/" && normalizedPathname.startsWith(`${item.href.replace(/\/+$/, "")}/`));
        const targetIndex = items.indexOf(item);
        const transitionType = targetIndex < currentIndex ? "nav-back" : "nav-forward";

        return (
          <li key={item.href} style={{ flexShrink: 0 }}>
            <Link
              aria-current={isCurrent ? "page" : undefined}
              className={linkClassName || "desktop-navigation__link"}
              href={showroomHref(item.href)}
              prefetch={false}
              onNavigate={onNavigate}
              transitionTypes={[transitionType]}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

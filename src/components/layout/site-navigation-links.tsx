"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SiteNavigationItem } from "@/types/content";

type SiteNavigationLinksProps = {
  className: string;
  items: readonly SiteNavigationItem[];
  linkClassName?: string;
  onNavigate?: () => void;
};

export function SiteNavigationLinks({
  className,
  items,
  linkClassName,
  onNavigate,
}: SiteNavigationLinksProps) {
  const pathname = usePathname();

  return (
    <ul className={className}>
      {items.map((item) => {
        const isCurrent =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(`${item.href}/`));

        return (
          <li key={item.href}>
            <Link
              aria-current={isCurrent ? "page" : undefined}
              className={linkClassName}
              href={item.href}
              onClick={onNavigate}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

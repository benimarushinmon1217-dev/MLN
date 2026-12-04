"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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
  const [showAdminControls, setShowAdminControls] = useState(false);

  useEffect(() => {
    let active = true;

    async function refreshAdminAccess() {
      try {
        const response = await fetch("/api/admin/auth/session", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const session = response.ok
          ? (await response.json()) as { showAdminControls?: unknown }
          : null;
        if (active) setShowAdminControls(session?.showAdminControls === true);
      } catch {
        if (active) setShowAdminControls(false);
      }
    }

    function handleSessionChange() {
      void refreshAdminAccess();
    }

    void refreshAdminAccess();
    window.addEventListener("mln:cms-session-changed", handleSessionChange);
    window.addEventListener("focus", handleSessionChange);

    return () => {
      active = false;
      window.removeEventListener("mln:cms-session-changed", handleSessionChange);
      window.removeEventListener("focus", handleSessionChange);
    };
  }, []);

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
      {showAdminControls ? (
        <li key="/admin">
          <Link
            aria-current={
              pathname === "/admin" || pathname.startsWith("/admin/")
                ? "page"
                : undefined
            }
            className={linkClassName}
            href="/admin"
            onClick={onNavigate}
          >
            Admin Controls
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

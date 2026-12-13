import { showroomHref } from "@/lib/showroom-href";
import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    transitionTypes?: LinkProps["transitionTypes"];
    variant?: "primary" | "secondary" | "ghost" | "outline";
    size?: "small" | "default" | "large";
    children: ReactNode;
  };

export function ButtonLink({
  href,
  variant = "primary",
  size = "default",
  className = "",
  children,
  transitionTypes = ["nav-forward"],
  ...props
}: ButtonLinkProps) {
  const sizeClass = size === "small" ? "btn--small" : size === "large" ? "btn--large" : "";
  return (
    <Link
      className={`btn btn--${variant} ${sizeClass} ${className}`.trim()}
      href={showroomHref(href)}
      transitionTypes={transitionTypes}
      {...props}
    >
      {children}
    </Link>
  );
}

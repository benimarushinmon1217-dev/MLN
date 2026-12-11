import { showroomHref } from "@/lib/showroom-href";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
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
  ...props
}: ButtonLinkProps) {
  const sizeClass = size === "small" ? "btn--small" : size === "large" ? "btn--large" : "";
  return (
    <a
      className={`btn btn--${variant} ${sizeClass} ${className}`.trim()}
      href={showroomHref(href)}
      {...props}
    >
      {children}
    </a>
  );
}
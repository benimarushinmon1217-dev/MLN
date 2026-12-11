import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type ButtonLinkProps = Omit<LinkProps, "href"> &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: LinkProps["href"];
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
    <Link
      className={`btn btn--${variant} ${sizeClass} ${className}`.trim()}
      href={href}
      {...props}
    >
      {children}
    </Link>
  );
}
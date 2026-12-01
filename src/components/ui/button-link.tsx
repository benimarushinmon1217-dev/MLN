import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type ButtonLinkProps = Omit<LinkProps, "href"> &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: LinkProps["href"];
    variant?: "primary" | "secondary" | "light" | "outline-light";
    children: ReactNode;
  };

export function ButtonLink({
  href,
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={`button button--${variant} ${className}`.trim()}
      href={href}
      {...props}
    >
      {children}
    </Link>
  );
}

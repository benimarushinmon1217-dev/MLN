import type { ComponentPropsWithoutRef } from "react";

type ContainerProps = ComponentPropsWithoutRef<"div"> & {
  size?: "default" | "wide" | "narrow";
};

export function Container({ className = "", size = "default", ...props }: ContainerProps) {
  const sizeClass = size === "wide" ? "container-wide" : size === "narrow" ? "container-narrow" : "container";
  return <div className={`${sizeClass} ${className}`.trim()} {...props} />;
}
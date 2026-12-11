import type { CSSProperties, ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  direction?: "up" | "left" | "right";
  delay?: number;
  stagger?: boolean;
};

export function Reveal({ children, direction = "up", delay = 0, stagger = false }: RevealProps) {
  return (
    <div
      data-reveal={direction}
      data-stagger={stagger || undefined}
      style={delay ? { "--reveal-delay": String(delay) + "ms" } as CSSProperties : undefined}
    >
      {children}
    </div>
  );
}

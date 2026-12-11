"use client";

import { useEffect } from "react";

export function ScrollEffects() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;

    const sentinel = document.querySelector("[data-header-sentinel]");
    const header = document.querySelector(".site-header");
    const main = document.getElementById("main-content");
    if (!sentinel || !header || !main) return;

    const headerObserver = new IntersectionObserver(([entry]) => {
      header.classList.toggle("is-compact", entry.boundingClientRect.bottom <= 0);
    });
    headerObserver.observe(sentinel);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observed = new WeakSet<Element>();
    const revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        revealObserver.unobserve(entry.target);
        if (!motion.matches && entry.boundingClientRect.top >= window.innerHeight * 0.7) {
          entry.target.classList.add("is-revealing");
        }
      }
    }, { rootMargin: "0px 0px -6% 0px" });

    const observeNewReveals = () => {
      for (const node of main.querySelectorAll("[data-reveal]")) {
        if (observed.has(node)) continue;
        observed.add(node);
        revealObserver.observe(node);
      }
    };

    observeNewReveals();
    const routeObserver = new MutationObserver(observeNewReveals);
    routeObserver.observe(main, { childList: true, subtree: true });

    return () => {
      routeObserver.disconnect();
      revealObserver.disconnect();
      headerObserver.disconnect();
    };
  }, []);

  return null;
}

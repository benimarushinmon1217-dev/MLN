"use client";

import { useEffect } from "react";

const MOTION_SECTIONS = ".apex-kinetic-section, .page-hero, .hero-section, .home-final-cta";
const MOTION_TARGETS = "[data-reveal], " + MOTION_SECTIONS;

export function ScrollEffects() {
  useEffect(() => {
    const sentinel = document.querySelector("[data-header-sentinel]");
    const header = document.querySelector(".site-header");
    const main = document.getElementById("main-content");
    if (!sentinel || !header || !main) return;

    const headerObserver = "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          header.classList.toggle("is-compact", entry.boundingClientRect.bottom <= 0);
        })
      : null;
    headerObserver?.observe(sentinel);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const revealTargets = new Set<Element>();
    const motionTargets = new Set<Element>();

    const revealObserver = "IntersectionObserver" in window
      ? new IntersectionObserver((entries, observer) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            revealTargets.delete(entry.target);
            if (!reducedMotion.matches && entry.boundingClientRect.top >= window.innerHeight * 0.7) {
              entry.target.classList.add("is-revealing");
            }
          }
        }, { rootMargin: "0px 0px -6% 0px" })
      : null;

    const motionObserver = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
          for (const entry of entries) {
            entry.target.classList.toggle("is-motion-active", entry.isIntersecting);
          }
        }, { rootMargin: "100px 0px" })
      : null;

    function visitTargets(node: Node, visit: (element: Element) => void) {
      if (!(node instanceof Element)) return;
      if (node.matches(MOTION_TARGETS)) visit(node);
      node.querySelectorAll(MOTION_TARGETS).forEach(visit);
    }

    function register(element: Element) {
      if (element.matches("[data-reveal]") && revealObserver && !revealTargets.has(element)) {
        revealTargets.add(element);
        revealObserver.observe(element);
      }
      if (element.matches(MOTION_SECTIONS) && motionObserver && !motionTargets.has(element)) {
        motionTargets.add(element);
        motionObserver.observe(element);
      }
    }

    function unregister(element: Element) {
      if (revealTargets.delete(element)) revealObserver?.unobserve(element);
      if (motionTargets.delete(element)) {
        motionObserver?.unobserve(element);
        element.classList.remove("is-motion-active");
      }
    }

    main.querySelectorAll("[data-reveal], " + MOTION_SECTIONS).forEach(register);

    const routeObserver = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => visitTargets(node, register));
        record.removedNodes.forEach((node) => visitTargets(node, unregister));
      }
    });
    routeObserver.observe(main, { childList: true, subtree: true });

    const root = document.documentElement;
    const syncDocumentVisibility = () => {
      root.toggleAttribute("data-document-hidden", document.visibilityState === "hidden");
    };
    syncDocumentVisibility();
    document.addEventListener("visibilitychange", syncDocumentVisibility);

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let pointerHost: HTMLElement | null = null;
    let pointerRect: DOMRect | null = null;
    let pointerX = 0;
    let pointerY = 0;
    let pointerFrame = 0;

    function clearPointerLight() {
      if (pointerHost) pointerHost.removeAttribute("data-pointer-active");
      pointerHost = null;
      pointerRect = null;
    }

    function updatePointerLight() {
      pointerFrame = 0;
      if (!pointerHost || !pointerRect || pointerRect.width === 0 || pointerRect.height === 0) return;
      const x = Math.max(0, Math.min(100, ((pointerX - pointerRect.left) / pointerRect.width) * 100));
      const y = Math.max(0, Math.min(100, ((pointerY - pointerRect.top) / pointerRect.height) * 100));
      pointerHost.style.setProperty("--kinetic-pointer-x", x + "%");
      pointerHost.style.setProperty("--kinetic-pointer-y", y + "%");
    }

    function handlePointerMove(event: PointerEvent) {
      if (!finePointer.matches || !(event.target instanceof Element)) return;
      const nextHost = event.target.closest<HTMLElement>("[data-kinetic-host]");
      if (!nextHost) {
        clearPointerLight();
        return;
      }
      if (nextHost !== pointerHost) {
        clearPointerLight();
        pointerHost = nextHost;
        pointerRect = nextHost.getBoundingClientRect();
        nextHost.dataset.pointerActive = "true";
      } else if (!pointerRect) {
        pointerRect = nextHost.getBoundingClientRect();
      }
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!pointerFrame) pointerFrame = window.requestAnimationFrame(updatePointerLight);
    }

    function handlePointerOut(event: PointerEvent) {
      if (!(event.target instanceof Element)) return;
      const leavingHost = event.target.closest<HTMLElement>("[data-kinetic-host]");
      if (!leavingHost || (event.relatedTarget instanceof Node && leavingHost.contains(event.relatedTarget))) return;
      if (leavingHost === pointerHost) clearPointerLight();
    }

    function invalidatePointerRect() {
      pointerRect = null;
    }

    if (finePointer.matches) {
      main.addEventListener("pointermove", handlePointerMove, { passive: true });
      main.addEventListener("pointerout", handlePointerOut, { passive: true });
      window.addEventListener("scroll", invalidatePointerRect, { passive: true });
      window.addEventListener("resize", invalidatePointerRect, { passive: true });
    }

    return () => {
      headerObserver?.disconnect();
      revealObserver?.disconnect();
      motionObserver?.disconnect();
      routeObserver.disconnect();
      revealTargets.clear();
      motionTargets.clear();
      document.removeEventListener("visibilitychange", syncDocumentVisibility);
      root.removeAttribute("data-document-hidden");
      main.removeEventListener("pointermove", handlePointerMove);
      main.removeEventListener("pointerout", handlePointerOut);
      window.removeEventListener("scroll", invalidatePointerRect);
      window.removeEventListener("resize", invalidatePointerRect);
      if (pointerFrame) window.cancelAnimationFrame(pointerFrame);
      clearPointerLight();
    };
  }, []);

  return null;
}

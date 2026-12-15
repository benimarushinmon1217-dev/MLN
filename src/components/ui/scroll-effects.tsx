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
    const root = document.documentElement;
    const revealTargets = new Set<Element>();
    const motionTargets = new Set<Element>();
    const activeKineticSections = new Set<HTMLElement>();
    let parallaxFrame = 0;
    let parallaxTime = 0;
    let measureParallax = true;
    const parallaxOffsets = new Map<HTMLElement, { current: number; target: number }>();

    function updateKineticParallax(time: number) {
      parallaxFrame = 0;
      if (reducedMotion.matches || root.hasAttribute("data-motion-paused") || document.visibilityState === "hidden") {
        activeKineticSections.forEach((section) => section.style.removeProperty("--kinetic-scroll-y"));
        parallaxOffsets.clear();
        parallaxTime = 0;
        return;
      }

      // Read layout together only when scroll, resize, or visibility changes.
      if (measureParallax) {
        const targets = [...activeKineticSections].map((section) => {
          const rect = section.getBoundingClientRect();
          return [section, Math.max(-36, Math.min(36, (window.innerHeight / 2 - (rect.top + rect.height / 2)) * 0.065))] as const;
        });
        targets.forEach(([section, target]) => {
          const offset = parallaxOffsets.get(section) ?? { current: 0, target };
          offset.target = target;
          parallaxOffsets.set(section, offset);
        });
        measureParallax = false;
      }

      // Time-based damping stays consistent across 60 Hz and high-refresh screens.
      const elapsed = parallaxTime ? Math.min(64, time - parallaxTime) : 16.67;
      const blend = 1 - Math.exp(-elapsed / 115);
      parallaxTime = time;
      let settling = false;
      parallaxOffsets.forEach((offset, section) => {
        offset.current += (offset.target - offset.current) * blend;
        if (Math.abs(offset.target - offset.current) > 0.04) settling = true;
        else offset.current = offset.target;
        section.style.setProperty("--kinetic-scroll-y", offset.current.toFixed(2) + "px");
      });
      if (settling) parallaxFrame = window.requestAnimationFrame(updateKineticParallax);
      else parallaxTime = 0;
    }

    function scheduleKineticParallax() {
      if (activeKineticSections.size === 0 && parallaxOffsets.size === 0) return;
      measureParallax = true;
      if (!parallaxFrame) parallaxFrame = window.requestAnimationFrame(updateKineticParallax);
    }

    const revealObserver = "IntersectionObserver" in window
      ? new IntersectionObserver((entries, observer) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            revealTargets.delete(entry.target);
            const wasPending = entry.target.classList.contains("is-reveal-pending");
            entry.target.classList.remove("is-reveal-pending");
            entry.target.classList.add("is-revealed");
            if (wasPending && !reducedMotion.matches && !root.hasAttribute("data-motion-paused")) {
              entry.target.classList.add("is-revealing");
            }
          }
        }, { rootMargin: "0px 0px -3% 0px", threshold: 0.01 })
      : null;

    const motionObserver = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
          for (const entry of entries) {
            entry.target.classList.toggle("is-motion-active", entry.isIntersecting);
            if (entry.target instanceof HTMLElement && entry.target.matches(".apex-kinetic-section")) {
              if (entry.isIntersecting) activeKineticSections.add(entry.target);
              else {
                activeKineticSections.delete(entry.target);
                parallaxOffsets.delete(entry.target);
                entry.target.style.removeProperty("--kinetic-scroll-y");
              }
            }
          }
          scheduleKineticParallax();
        }, { rootMargin: "100px 0px" })
      : null;

    function visitTargets(node: Node, visit: (element: Element) => void) {
      if (!(node instanceof Element)) return;
      if (node.matches(MOTION_TARGETS)) visit(node);
      node.querySelectorAll(MOTION_TARGETS).forEach(visit);
    }

    function registerElements(elements: Iterable<Element>) {
      const revealCandidates: Element[] = [];
      const motionCandidates: Element[] = [];
      for (const element of elements) {
        if (element.matches("[data-reveal]") && revealObserver && !revealTargets.has(element) && !element.classList.contains("is-revealed")) {
          revealCandidates.push(element);
        }
        if (element.matches(MOTION_SECTIONS) && motionObserver && !motionTargets.has(element)) {
          motionCandidates.push(element);
        }
      }

      // Batch layout reads before mutating classes to prevent forced synchronous layouts.
      const shouldHideOffscreen = !reducedMotion.matches && !root.hasAttribute("data-motion-paused");
      const viewportHeight = shouldHideOffscreen ? window.innerHeight : 0;
      const offscreenReveals = shouldHideOffscreen
        ? revealCandidates.filter((element) => element.getBoundingClientRect().top >= viewportHeight)
        : [];

      for (const element of offscreenReveals) {
        element.classList.add("is-reveal-pending");
      }
      for (const element of revealCandidates) {
        revealTargets.add(element);
        revealObserver!.observe(element);
      }
      for (const element of motionCandidates) {
        motionTargets.add(element);
        motionObserver!.observe(element);
      }
    }

    function unregister(element: Element) {
      if (revealTargets.delete(element)) revealObserver?.unobserve(element);
      element.classList.remove("is-reveal-pending");
      if (motionTargets.delete(element)) {
        motionObserver?.unobserve(element);
        element.classList.remove("is-motion-active");
        if (element instanceof HTMLElement) {
          activeKineticSections.delete(element);
          parallaxOffsets.delete(element);
          element.style.removeProperty("--kinetic-scroll-y");
        }
      }
    }

    registerElements(main.querySelectorAll("[data-reveal], " + MOTION_SECTIONS));

    const routeObserver = new MutationObserver((records) => {
      const added: Element[] = [];
      for (const record of records) {
        record.addedNodes.forEach((node) => visitTargets(node, (element) => added.push(element)));
        record.removedNodes.forEach((node) => visitTargets(node, unregister));
      }
      if (added.length) registerElements(added);
    });
    routeObserver.observe(main, { childList: true, subtree: true });

    function finishPendingReveals() {
      if (!reducedMotion.matches && !root.hasAttribute("data-motion-paused")) return;
      revealTargets.forEach((target) => target.classList.remove("is-reveal-pending"));
      main?.querySelectorAll(".is-revealing").forEach(target => target.classList.remove("is-revealing"));
    }

    function finishRevealAnimation(event: AnimationEvent) {
      if (event.animationName !== "mln-fluid-enter" || !(event.target instanceof Element)) return;
      const target = event.target.closest("[data-reveal]");
      if (!target) return;
      const entering = target.getAnimations({ subtree: true }).some(animation =>
        animation instanceof CSSAnimation && animation.animationName === "mln-fluid-enter" && animation.playState === "running"
      );
      if (!entering) target.classList.remove("is-revealing");
    }
    main.addEventListener("animationend", finishRevealAnimation);

    function revealFocusedContent(event: FocusEvent) {
      if (!(event.target instanceof Element)) return;
      let target = event.target.closest("[data-reveal]");
      while (target) {
        target.classList.remove("is-reveal-pending", "is-revealing");
        target.classList.add("is-revealed");
        target = target.parentElement?.closest("[data-reveal]") ?? null;
      }
    }
    main.addEventListener("focusin", revealFocusedContent);

    const syncDocumentVisibility = () => {
      root.toggleAttribute("data-document-hidden", document.visibilityState === "hidden");
      scheduleKineticParallax();
    };
    syncDocumentVisibility();
    document.addEventListener("visibilitychange", syncDocumentVisibility);

    const motionPreferenceObserver = new MutationObserver(() => { finishPendingReveals(); scheduleKineticParallax(); });
    motionPreferenceObserver.observe(root, { attributes: true, attributeFilter: ["data-motion-paused", "data-document-hidden"] });
    window.addEventListener("scroll", scheduleKineticParallax, { passive: true });
    window.addEventListener("resize", scheduleKineticParallax, { passive: true });
    reducedMotion.addEventListener("change", scheduleKineticParallax);
    reducedMotion.addEventListener("change", finishPendingReveals);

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
      activeKineticSections.clear();
      parallaxOffsets.clear();
      main.querySelectorAll(".is-reveal-pending").forEach(target => target.classList.remove("is-reveal-pending"));
      main.removeEventListener("focusin", revealFocusedContent);
      main.removeEventListener("animationend", finishRevealAnimation);
      motionPreferenceObserver.disconnect();
      document.removeEventListener("visibilitychange", syncDocumentVisibility);
      window.removeEventListener("scroll", scheduleKineticParallax);
      window.removeEventListener("resize", scheduleKineticParallax);
      reducedMotion.removeEventListener("change", scheduleKineticParallax);
      reducedMotion.removeEventListener("change", finishPendingReveals);
      if (parallaxFrame) window.cancelAnimationFrame(parallaxFrame);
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

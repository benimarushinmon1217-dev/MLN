"use client";

import { useEffect, type MouseEvent } from "react";

const MOTION_STORAGE_KEY = "mln-motion";

function updateMotionControl(button: HTMLButtonElement, paused: boolean) {
  const label = paused ? "Resume decorative motion" : "Pause decorative motion";
  button.setAttribute("aria-pressed", String(paused));
  button.setAttribute("aria-label", label);
  button.title = label;
}

export function MotionToggle() {
  useEffect(() => {
    const button = document.querySelector<HTMLButtonElement>("[data-motion-toggle]");
    if (button) {
      updateMotionControl(
        button,
        document.documentElement.dataset.motionPaused === "true",
      );
    }
  }, []);

  function toggleMotion(event: MouseEvent<HTMLButtonElement>) {
    const root = document.documentElement;
    const button = event.currentTarget;
    const paused = root.dataset.motionPaused !== "true";

    if (paused) root.dataset.motionPaused = "true";
    else delete root.dataset.motionPaused;

    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, paused ? "paused" : "running");
    } catch {
      // The selected motion preference still applies for this page view.
    }

    updateMotionControl(button, paused);
  }

  return (
    <button
      aria-label="Pause decorative motion"
      aria-pressed="false"
      className="motion-toggle"
      data-motion-toggle=""
      onClick={toggleMotion}
      title="Pause decorative motion"
      type="button"
    >
      <svg aria-hidden="true" className="motion-toggle__pause" fill="none" viewBox="0 0 24 24">
        <path d="M8 5v14M16 5v14" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" />
      </svg>
      <svg aria-hidden="true" className="motion-toggle__resume" fill="none" viewBox="0 0 24 24">
        <path d="m8 5 11 7-11 7V5Z" fill="currentColor" />
      </svg>
    </button>
  );
}
"use client";

import { useEffect } from "react";

type Theme = "light" | "dark";
const THEME_STORAGE_KEY = "mln-theme";

export function ThemeToggle() {
  useEffect(() => {
    let storedTheme: string | null = null;
    try {
      storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // Keep the system preference when browser storage is unavailable.
    }
    const initialTheme: Theme =
      storedTheme === "dark" || storedTheme === "light"
        ? storedTheme
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";

    document.documentElement.dataset.theme = initialTheme;
  }, []);

  function toggleTheme() {
    const currentTheme = document.documentElement.dataset.theme;
    const nextTheme: Theme = currentTheme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // The selected theme still applies for the current page view.
    }
  }

  const buttonStyle: React.CSSProperties = {
    display: "grid",
    width: "2.5rem",
    height: "2.5rem",
    flex: "0 0 auto",
    placeItems: "center",
    border: "1px solid var(--color-silver-700)",
    borderRadius: "var(--radius-lg)",
    background: "var(--color-ink-light)",
    color: "var(--color-white)",
    cursor: "pointer",
    transition: "background-color var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast), transform var(--transition-fast)",
  };

  return (
    <button
      aria-label="Toggle color theme"
      onClick={toggleTheme}
      title="Toggle color theme"
      type="button"
      style={buttonStyle}
    >
      <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20">
        <path
          className="theme-toggle__moon"
          d="M20.2 15.3A8.4 8.4 0 0 1 8.7 3.8 8.5 8.5 0 1 0 20.2 15.3Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
        />
        <g
          className="theme-toggle__sun"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.8"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
        </g>
      </svg>
    </button>
  );
}
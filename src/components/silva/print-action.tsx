"use client";

import { useHydrated } from "./browser-state";

export function PrintAction() {
  const ready = useHydrated();
  return <button type="button" className="silva-button silva-screen-only" disabled={!ready} onClick={() => window.print()}>Print or save as PDF</button>;
}

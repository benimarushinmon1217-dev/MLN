"use client";

import { useRef, useState } from "react";
import { useHydrated } from "./browser-state";

export function CopyText({ text, label }: { text: string; label: string }) {
  const ready = useHydrated();
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  if (!ready) return null;

  return <div className="silva-copy">
    <button type="button" className="silva-button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        setStatus("Copied.");
        setManual(false);
      } catch {
        setManual(true);
        setStatus("Select and copy the text below.");
      }
    }}>{label}</button>
    <span className="silva-announcer" role="status">{status}</span>
    {manual && <textarea className="silva-input silva-copy-field" aria-label="Text to copy" ref={field}
      rows={3} readOnly value={text} onFocus={() => field.current?.select()} />}
  </div>;
}

export function ShareActions({ title, path }: { title: string; path: string }) {
  const ready = useHydrated();
  const [useClipboard, setUseClipboard] = useState(false);
  if (!ready) return null;
  const url = new URL(path, window.location.origin).href;
  return <div className="silva-actions">
    {typeof navigator.share === "function" && !useClipboard && <button className="silva-button" type="button"
      onClick={async () => {
        try {
          await navigator.share({ title, url });
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) setUseClipboard(true);
        }
      }}>Share</button>}
    <CopyText text={url} label="Copy link" />
  </div>;
}

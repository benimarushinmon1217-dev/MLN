"use client";

import Image from "next/image";
import { ApprovedImage } from "@/components/content/approved-image";
import { useId, useRef, useState } from "react";
import type { GalleryImage } from "@/types/content";
import { useHydrated } from "./browser-state";

export function ProductGallery({ images, title }: { images: GalleryImage[]; title: string }) {
  const ready = useHydrated();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [open, setOpen] = useState(false);
  const id = useId();
  const image = images[index];

  function move(direction: number) {
    setIndex((current) => (current + direction + images.length) % images.length);
    setZoom(false);
  }

  return <div className="silva-gallery" data-reveal="left">
    <figure className="product-detail__media">
      <ApprovedImage alt={images[0].alt} src={images[0].src} fill loading="eager" fetchPriority="high" className="product-detail__image" />
    </figure>
    <button type="button" className="silva-button" ref={trigger} disabled={!ready} aria-haspopup="dialog" aria-controls={id}
      onClick={() => {
        setIndex(0);
        setZoom(false);
        setOpen(true);
        dialog.current?.showModal();
      }}>Explore {images.length > 1 ? "images" : "image"}</button>
    <noscript><ul className="silva-actions">{images.map((item, position) => <li key={item.src}>
      <a href={item.src}>Open image {position + 1}</a>
    </li>)}</ul></noscript>
    <dialog className="silva-gallery-dialog" id={id} ref={dialog} aria-labelledby={`${id}-title`}
      onClose={() => { setOpen(false); trigger.current?.focus(); }}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      onKeyDown={(event) => {
        if (images.length > 1 && (event.key === "ArrowLeft" || event.key === "ArrowRight") && !zoom) {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <div className="silva-gallery-body">
        <div className="silva-gallery-header">
          <h2 id={`${id}-title`}>{title} images</h2>
          <button className="silva-button" type="button" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {open && <>
          <figure className="silva-gallery-figure">
            <div className={`silva-gallery-stage${zoom ? " silva-gallery-stage--zoom" : ""}`}
              onTouchStart={(event) => {
                const point = event.changedTouches[0];
                touch.current = { x: point.clientX, y: point.clientY };
              }} onTouchEnd={(event) => {
                if (!touch.current || zoom || images.length <= 1) return;
                const point = event.changedTouches[0];
                const dx = point.clientX - touch.current.x;
                const dy = point.clientY - touch.current.y;
                if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
                touch.current = null;
              }}>
              <div className="silva-gallery-canvas"><Image src={image.src} alt={image.alt} fill sizes="(max-width: 48rem) 95vw, 60rem" /></div>
            </div>
            <figcaption className="silva-meta" aria-live="polite">Image {index + 1} of {images.length}. {image.caption ?? image.alt}</figcaption>
          </figure>
          <div className="silva-actions">
            {images.length > 1 && <button className="silva-button" type="button" onClick={() => move(-1)}>Previous image</button>}
            <button className="silva-button" type="button" aria-pressed={zoom} onClick={() => setZoom((value) => !value)}>{zoom ? "Fit image" : "Zoom in"}</button>
            {images.length > 1 && <button className="silva-button" type="button" onClick={() => move(1)}>Next image</button>}
          </div>
        </>}
      </div>
    </dialog>
  </div>;
}

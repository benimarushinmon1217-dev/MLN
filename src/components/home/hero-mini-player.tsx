"use client";

import Image from "next/image";
import { useRef, useState, type MouseEvent } from "react";
import { PromoVideo } from "./promo-video";

const promoClips = [
  {
    id: "overview",
    title: "Company overview",
    detail: "Modern Life Network Incorporated · Philippines",
    meta: "Company overview",
    src: "/videos/mln-company-promo.mp4",
    poster: "/images/office-location-poster.webp",
    orientation: "landscape",
  },
  {
    id: "feature-01",
    title: "MLN Video 01",
    detail: "Portrait video · 51 sec",
    meta: "Portrait · 51 sec",
    src: "/videos/mln-video-01-web.mp4",
    orientation: "portrait",
  },
  {
    id: "feature-02",
    title: "MLN Video 02",
    detail: "Portrait video · 32 sec",
    meta: "Portrait · 32 sec",
    src: "/videos/mln-video-02-web.mp4",
    orientation: "portrait",
  },
] as const;

type PromoClipId = (typeof promoClips)[number]["id"];

export function HeroVideoDock() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedClipId, setSelectedClipId] = useState<PromoClipId>("overview");
  const selectedClip = promoClips.find((clip) => clip.id === selectedClipId) ?? promoClips[0];

  function openPlayer() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;

    setIsOpen(true);
    dialog.showModal();
  }

  function closePlayer() {
    dialogRef.current?.close();
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closePlayer();
  }

  function handleDialogClose() {
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <>
      <aside aria-label="MLN video collection" className="hero-video-dock">
        <button
          aria-controls="hero-company-video-dialog"
          aria-haspopup="dialog"
          aria-label="Open the Modern Life Network video collection"
          className="hero-video-dock__trigger"
          onClick={openPlayer}
          ref={triggerRef}
          type="button"
        >
          <span className="hero-video-dock__thumbnail">
            <Image
              alt=""
              height={180}
              fetchPriority="low"
              sizes="(max-width: 700px) 5rem, 8rem"
              src="/images/office-location-poster-thumb.webp"
              width={320}
            />
            <span aria-hidden="true" className="hero-video-dock__play">
              <svg viewBox="0 0 24 24">
                <path d="M8 5.8v12.4L18 12 8 5.8Z" />
              </svg>
            </span>
          </span>
          <span className="hero-video-dock__copy">
            <span className="hero-video-dock__eyebrow">MLN video collection</span>
            <span className="hero-video-dock__title">3 videos to explore</span>
          </span>
          <span aria-hidden="true" className="hero-video-dock__launch">↗</span>
        </button>
      </aside>

      <dialog
        aria-labelledby="hero-company-video-title"
        className="hero-video-modal"
        id="hero-company-video-dialog"
        onClick={closeOnBackdrop}
        onClose={handleDialogClose}
        ref={dialogRef}
      >
        <section className="hero-video-modal__panel">
          <header className="hero-video-modal__header">
            <div>
              <p className="hero-video-modal__eyebrow">Get to know MLN</p>
              <h2 id="hero-company-video-title">{selectedClip.title}</h2>
            </div>
            <button
              aria-label="Close video player"
              className="hero-video-modal__close"
              onClick={closePlayer}
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </header>
          <div className={"hero-video-modal__video" + (selectedClip.orientation === "portrait" ? " hero-video-modal__video--portrait" : "")}>
            {isOpen ? (
              <PromoVideo
                key={selectedClip.id}
                orientation={selectedClip.orientation}
                poster={"poster" in selectedClip ? selectedClip.poster : undefined}
                src={selectedClip.src}
                title={selectedClip.title}
              />
            ) : null}
          </div>
          <p className="hero-video-modal__caption">{selectedClip.detail}</p>
          <div aria-label="Choose a video" className="hero-video-modal__playlist" role="group">
            {promoClips.map((clip, index) => (
              <button
                aria-pressed={clip.id === selectedClip.id}
                className="hero-video-modal__clip"
                key={clip.id}
                onClick={() => setSelectedClipId(clip.id)}
                type="button"
              >
                <span aria-hidden="true" className="hero-video-modal__clip-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="hero-video-modal__clip-copy">
                  <span className="hero-video-modal__clip-title">{clip.title}</span>
                  <span className="hero-video-modal__clip-meta">{clip.meta}</span>
                </span>
                <span aria-hidden="true" className="hero-video-modal__clip-play">▶</span>
              </button>
            ))}
          </div>
        </section>
      </dialog>
    </>
  );
}

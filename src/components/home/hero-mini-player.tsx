"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import promoClips from "@/content/video-collection.json";
import { PromoVideo } from "./promo-video";

export function HeroVideoDock() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedClip = promoClips[selectedIndex] ?? promoClips[0];

  useEffect(() => {
    if (!isOpen || !feedRef.current) return;
    const feed = feedRef.current;
    feed.scrollTop = 0;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const observer = new IntersectionObserver(entries => {
      const visible = entries.find(entry => entry.isIntersecting && entry.intersectionRatio >= .65);
      if (visible) setSelectedIndex(Number((visible.target as HTMLElement).dataset.clipIndex));
    }, { root: feed, threshold: [.65] });
    feed.querySelectorAll("[data-clip-index]").forEach(item => observer.observe(item));
    return () => {
      observer.disconnect();
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  function goToClip(index: number) {
    const feed = feedRef.current;
    if (!feed) return;
    const next = Math.max(0, Math.min(promoClips.length - 1, index));
    setSelectedIndex(next);
    feed.scrollTo({ top: next * feed.clientHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function handleFeedKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLVideoElement) return;
    if (event.key === "ArrowDown" || event.key === "PageDown") goToClip(selectedIndex + 1);
    else if (event.key === "ArrowUp" || event.key === "PageUp") goToClip(selectedIndex - 1);
    else return;
    event.preventDefault();
  }

  function openPlayer() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;

    setSelectedIndex(0);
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
            <span className="hero-video-dock__title">{promoClips.length} videos to explore</span>
          </span>
          <span aria-hidden="true" className="hero-video-dock__launch">↗</span>
        </button>
      </aside>

      <dialog
        aria-labelledby="hero-company-video-title"
        className="hero-video-modal hero-video-modal--feed"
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
          <div className="mln-video-feed" ref={feedRef} tabIndex={0} role="region" aria-label="MLN videos. Swipe up or down, or use arrow keys to browse." onKeyDown={handleFeedKey}>
            {isOpen ? promoClips.map((clip, index) => (
              <article className="mln-video-feed__item" key={clip.id} data-clip-index={index} aria-label={clip.title}>
                <div className="mln-video-feed__screen">
                  {Math.abs(index - selectedIndex) <= 1 ? <PromoVideo
                    active={index === selectedIndex}
                    orientation={clip.orientation === "portrait" ? "portrait" : "landscape"}
                    poster={"poster" in clip ? clip.poster : undefined}
                    src={clip.src}
                    title={clip.title}
                  /> : <span className="mln-video-feed__placeholder" aria-hidden="true">MLN</span>}
                </div>
                <div className="mln-video-feed__caption">
                  <span>MODERN LIFE NETWORK</span>
                  <h3>{clip.title}</h3>
                  <p>{clip.detail}</p>
                  <small>{index === promoClips.length - 1 ? "You’re all caught up · More videos coming soon" : "Swipe or scroll for the next video ↓"}</small>
                </div>
              </article>
            )) : null}
          </div>
          <nav className="mln-video-feed__navigation" aria-label="Video navigation">
            <button type="button" aria-label="Previous video" disabled={selectedIndex === 0} onClick={() => goToClip(selectedIndex - 1)}>↑</button>
            <output aria-live="polite" aria-label="Video position">{selectedIndex + 1} / {promoClips.length}</output>
            <button type="button" aria-label="Next video" disabled={selectedIndex === promoClips.length - 1} onClick={() => goToClip(selectedIndex + 1)}>↓</button>
          </nav>
        </section>
      </dialog>
    </>
  );
}

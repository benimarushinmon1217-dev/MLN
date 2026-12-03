"use client";

import { useEffect, useRef, useState } from "react";

export function PromoVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = false;
    void video.play().then(
      () => setAutoplayBlocked(false),
      () => setAutoplayBlocked(true),
    );
  }, []);

  async function playWithSound() {
    const video = videoRef.current;
    if (!video) return;

    video.muted = false;
    try {
      await video.play();
      setAutoplayBlocked(false);
    } catch {
      setAutoplayBlocked(true);
    }
  }

  return (
    <>
      <video
        ref={videoRef}
        aria-label="Modern Life Network company promotional video"
        autoPlay
        controls
        loop
        onPlay={() => setAutoplayBlocked(false)}
        playsInline
        preload="metadata"
        poster="/images/office-location.png"
      >
        <source src="/videos/mln-company-promo.mp4" type="video/mp4" />
        Your browser does not support the video element.
      </video>
      {autoplayBlocked ? (
        <button className="hero-video__audio-fallback" onClick={playWithSound} type="button">
          Play video with sound
        </button>
      ) : null}
    </>
  );
}

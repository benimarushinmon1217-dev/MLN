"use client";

import { useEffect, useRef } from "react";

type PromoVideoProps = {
  active?: boolean;
  orientation: "landscape" | "portrait";
  poster?: string;
  src: string;
  title: string;
};

export function PromoVideo({ active = true, orientation, poster, src, title }: PromoVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let resumeAfterHidden = false;
    function playVideo() {
      void video!.play().catch(() => { /* Native play controls remain available if playback is blocked. */ });
    }
    function syncPlayback() {
      if (document.visibilityState === "hidden") {
        resumeAfterHidden = active && !video!.paused;
        video!.pause();
      } else if (active && resumeAfterHidden) {
        resumeAfterHidden = false;
        playVideo();
      }
    }
    if (active && document.visibilityState !== "hidden") playVideo();
    else video.pause();
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      document.removeEventListener("visibilitychange", syncPlayback);
      video.pause();
    };
  }, [active]);

  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (!video) return;
      video.pause();
      for (const source of video.querySelectorAll("source")) {
        source.removeAttribute("src");
      }
      video.load();
    };
  }, []);

  return (
    <video
      ref={videoRef}
      aria-label={title}
      className={"hero-video-modal__media hero-video-modal__media--" + orientation}
      autoPlay={active}
      controls
      playsInline
      preload={active ? "metadata" : "none"}
      poster={poster}
    >
      <source src={src} type="video/mp4" />
      Your browser does not support the video element.
    </video>
  );
}

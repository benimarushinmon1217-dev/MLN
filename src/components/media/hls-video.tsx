"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { hlsManifestForMp4 } from "@/lib/video-stream";

type HlsVideoProps = {
  active?: boolean;
  ariaLabel: string;
  autoPlay?: boolean;
  className?: string;
  poster?: string;
  preload?: "none" | "metadata" | "auto";
  src: string;
  style?: CSSProperties;
};

export function HlsVideo({
  active = true,
  ariaLabel,
  autoPlay = false,
  className,
  poster,
  preload = "metadata",
  src,
  style,
}: HlsVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsSrc = hlsManifestForMp4(src);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !active) return;

    let disposed = false;
    let hls: { destroy: () => void } | undefined;
    let startHlsLoad: (() => void) | undefined;
    let resumeAfterHidden = false;

    function play() {
      void video!.play().catch(() => {
        // Native controls remain available when autoplay is blocked.
      });
    }

    function loadMp4Fallback() {
      if (disposed) return;
      video!.src = src;
      video!.load();
      if (autoPlay && document.visibilityState !== "hidden") play();
    }

    function syncVisibility() {
      if (document.visibilityState === "hidden") {
        resumeAfterHidden = !video!.paused;
        video!.pause();
      } else if (resumeAfterHidden) {
        resumeAfterHidden = false;
        play();
      }
    }

    document.addEventListener("visibilitychange", syncVisibility);

    // Do not render a fetchable MP4 source: browsers may preload it before hydration.
    // Assign the MP4 only when HLS is unavailable or fails.
    video.removeAttribute("src");
    video.load();

    if (!hlsSrc) {
      loadMp4Fallback();
    } else if (
      video.canPlayType("application/vnd.apple.mpegurl") ||
      video.canPlayType("application/x-mpegURL")
    ) {
      video.src = hlsSrc;
      video.load();
      if (autoPlay) play();
    } else {
      void import("hls.js").then(({ default: Hls }) => {
        if (disposed) return;
        if (!Hls.isSupported()) {
          loadMp4Fallback();
          return;
        }

        const instance = new Hls({ enableWorker: false, lowLatencyMode: false, autoStartLoad: autoPlay });
        hls = instance;
        startHlsLoad = () => instance.startLoad();
        if (!autoPlay) video.addEventListener("play", startHlsLoad);
        instance.on(Hls.Events.MANIFEST_PARSED, () => {
          if (autoPlay && document.visibilityState !== "hidden") play();
        });
        instance.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal || disposed) return;
          instance.destroy();
          hls = undefined;
          loadMp4Fallback();
        });
        instance.loadSource(hlsSrc);
        instance.attachMedia(video);
      }).catch(loadMp4Fallback);
    }

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", syncVisibility);
      if (startHlsLoad) video.removeEventListener("play", startHlsLoad);
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [active, autoPlay, hlsSrc, src]);

  return (
    <video
      ref={videoRef}
      aria-label={ariaLabel}
      className={className}
      controls
      playsInline
      preload={active ? preload : "none"}
      poster={poster}
      style={style}
      data-hls-src={hlsSrc ?? undefined}
      data-mp4-fallback={src}
    >
      <source type="video/mp4" />
      <a href={src}>Open the video file</a>
    </video>
  );
}

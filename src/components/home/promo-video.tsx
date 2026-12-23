"use client";

import { HlsVideo } from "@/components/media/hls-video";

type PromoVideoProps = {
  active?: boolean;
  orientation: "landscape" | "portrait";
  poster?: string;
  src: string;
  title: string;
};

export function PromoVideo({ active = true, orientation, poster, src, title }: PromoVideoProps) {
  return (
    <HlsVideo
      active={active}
      ariaLabel={title}
      autoPlay={active}
      className={"hero-video-modal__media hero-video-modal__media--" + orientation}
      poster={poster}
      preload={active ? "metadata" : "none"}
      src={src}
    />
  );
}

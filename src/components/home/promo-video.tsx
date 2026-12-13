type PromoVideoProps = {
  orientation: "landscape" | "portrait";
  poster?: string;
  src: string;
  title: string;
};

export function PromoVideo({ orientation, poster, src, title }: PromoVideoProps) {
  return (
    <video
      aria-label={title}
      className={"hero-video-modal__media hero-video-modal__media--" + orientation}
      controls
      playsInline
      preload="none"
      poster={poster}
    >
      <source src={src} type="video/mp4" />
      Your browser does not support the video element.
    </video>
  );
}
"use client";

import { useEffect, useRef } from "react";

const VIDEO_SRC = "/como%20funciona/REACHLY%20FILM.mp4";
const MEDIUM_VOLUME = 0.5;

function playVideo(video: HTMLVideoElement) {
  video.volume = MEDIUM_VOLUME;
  video.muted = false;
  void video.play().catch(() => undefined);
}

export function ReachlyFilm() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.loop = true;
    playVideo(video);
  }, []);

  return (
    <video
      ref={videoRef}
      aria-label="REACHLY FILM"
      autoPlay
      className="h-full w-full"
      disablePictureInPicture
      loop
      muted={false}
      onCanPlay={(event) => playVideo(event.currentTarget)}
      onPause={(event) => {
        if (!event.currentTarget.ended) playVideo(event.currentTarget);
      }}
      onVolumeChange={(event) => {
        const video = event.currentTarget;
        if (video.volume !== MEDIUM_VOLUME) video.volume = MEDIUM_VOLUME;
        if (video.muted) video.muted = false;
      }}
      playsInline
      preload="auto"
      src={VIDEO_SRC}
    />
  );
}

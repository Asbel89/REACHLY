"use client";

import { useEffect, useRef } from "react";

const VIDEO_SRC = "/como%20funciona/REACHLY%20FILM.mp4";
const VIDEO_VOLUME = 0.35;

async function playVideo(video: HTMLVideoElement) {
  video.volume = VIDEO_VOLUME;

  try {
    await video.play();
  } catch {
    // Browsers can block unmuted autoplay. Start muted, then unmute without pausing.
    video.muted = true;
    try {
      await video.play();
    } catch {
      return;
    }
  }

  video.muted = false;
  video.volume = VIDEO_VOLUME;
}

export function ReachlyFilm() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.loop = true;
    void playVideo(video);
  }, []);

  return (
    <video
      ref={videoRef}
      aria-label="REACHLY FILM"
      autoPlay
      className="h-full w-full"
      disablePictureInPicture
      loop
      muted
      onCanPlay={(event) => void playVideo(event.currentTarget)}
      onPause={(event) => {
        if (!event.currentTarget.ended) void playVideo(event.currentTarget);
      }}
      playsInline
      preload="auto"
      src={VIDEO_SRC}
    />
  );
}

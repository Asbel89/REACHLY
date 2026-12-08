"use client";

import { useEffect, useRef } from "react";

const VIDEO_SRC = "/como%20funciona/REACHLY%20FILM.mp4";
const VIDEO_VOLUME = 0.35;

async function playVideo(video: HTMLVideoElement) {
  video.volume = VIDEO_VOLUME;
  video.muted = false;

  try {
    await video.play();
    return;
  } catch {
    // Browsers often block unmuted autoplay; retry without sound.
  }

  video.muted = true;

  try {
    await video.play();
  } catch {
    // Browsers may require a user gesture. Leave the video ready to start.
  }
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
      playsInline
      preload="auto"
      src={VIDEO_SRC}
    />
  );
}

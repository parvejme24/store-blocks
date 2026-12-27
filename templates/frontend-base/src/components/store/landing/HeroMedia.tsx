"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { parseVideo, youtubeEmbed } from "@/lib/video";
import { SafeImage } from "../SafeImage";

const LABELS = {
  en: { play: "Play video", pause: "Pause video" },
  bn: { play: "ভিডিও চালান", pause: "ভিডিও থামান" }
} as const;

const CONTROL_POSITION = {
  "bottom-right": "bottom-3 right-3",
  "bottom-left": "bottom-3 left-3",
  "top-right": "right-3 top-3"
} as const;

/** Size a 16:9 frame so it covers the container like object-fit: cover. */
function useCoverSize(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const update = () => {
      const scale = Math.max(element.clientWidth / 16, element.clientHeight / 9);
      setSize({ width: Math.ceil(scale * 16) + 2, height: Math.ceil(scale * 9) + 2 });
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    update();
    return () => observer.disconnect();
  }, [enabled]);
  return { ref, size };
}

/**
 * The hero shows an image or a video, never both. With a video, the owner's image is not
 * used: YouTube videos show YouTube's thumbnail while loading, files show their first frame.
 * Video plays muted on a loop, never autoplays for visitors who prefer reduced motion, and a
 * pause button is always available (WCAG 2.2.2).
 */
export function HeroMedia({ image, alt, video, locale = "en", eager = false, control = "bottom-right" }: {
  image: string;
  alt: string;
  video?: string;
  locale?: "en" | "bn";
  eager?: boolean;
  control?: keyof typeof CONTROL_POSITION;
}) {
  const source = parseVideo(video);
  const reduceMotion = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const fileRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const { ref: boxRef, size } = useCoverSize(source?.kind === "youtube");
  const t = LABELS[locale];

  // Autoplay once mounted, unless the visitor prefers reduced motion.
  useEffect(() => {
    if (!source || reduceMotion) return;
    setStarted(true);
    setPlaying(true);
  }, [source?.kind, video, reduceMotion]); // eslint-disable-line react-hooks/exhaustive-deps -- source is derived from video

  useEffect(() => {
    const element = fileRef.current;
    if (!element || !started) return;
    if (playing) void element.play().catch(() => setPlaying(false));
    else element.pause();
  }, [playing, started]);

  function toggle() {
    if (!started) { setStarted(true); setPlaying(true); return; }
    const next = !playing;
    setPlaying(next);
    if (source?.kind === "youtube") {
      frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: next ? "playVideo" : "pauseVideo", args: [] }), "*");
    }
  }

  if (!source) return <SafeImage src={image} alt={alt} eager={eager} className="h-full w-full" />;

  return (
    <div ref={boxRef} className="relative h-full w-full overflow-hidden bg-black">
      {source.kind === "youtube" && <SafeImage src={`https://i.ytimg.com/vi/${source.id}/hqdefault.jpg`} alt={alt} eager={eager} className="absolute inset-0 h-full w-full object-cover" />}
      {source.kind === "file" ? (
        <video
          ref={fileRef}
          // "#t=0.1" makes browsers paint the first frame before playback starts.
          src={`${source.url}#t=0.1`}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={alt}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : started && size.width > 0 ? (
        <iframe
          ref={frameRef}
          src={youtubeEmbed(source.id, { autoplay: 1, mute: 1, loop: 1, playlist: source.id, controls: 0, playsinline: 1, modestbranding: 1, enablejsapi: 1 })}
          title={alt}
          allow="autoplay; encrypted-media; picture-in-picture"
          tabIndex={-1}
          style={{ width: size.width, height: size.height }}
          className="pointer-events-none absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 border-0"
        />
      ) : null}
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? t.pause : t.play}
        aria-pressed={playing}
        className={`absolute z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white shadow-lg backdrop-blur transition-colors hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40 ${CONTROL_POSITION[control]}`}
      >
        {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

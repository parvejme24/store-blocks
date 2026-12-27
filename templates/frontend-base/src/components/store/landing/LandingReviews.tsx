"use client";

import { parseVideo, youtubeEmbed } from "@/lib/video";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Play, Quote, Star } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { ReviewSlider } from "./ReviewSlider";
import { SafeImage } from "../SafeImage";
import { editable, editableItem } from "@/lib/live-edit";

export type LandingReviewsCopy = {
  eyebrow: string; title: string; intro: string; textTitle: string; videoTitle: string;
  previousLabel?: string; nextLabel?: string;
  sampleLabel: string; videoPlaceholder: string; playLabel: string; videoError: string;
  text: { id: string; author: string; quote: string; rating: number; sample: boolean }[];
  videos: { id: string; author: string; title: string; poster: string; url: string; sample: boolean; captionsUrl?: string; captionsLanguage?: string; transcript?: string }[];
};

/** Review videos play on request, so YouTube embeds start automatically once opened. */
function videoSource(url: string): { kind: "youtube" | "file"; url: string } | null {
  const source = parseVideo(url);
  if (!source) return null;
  return source.kind === "youtube" ? { kind: "youtube", url: youtubeEmbed(source.id, { autoplay: 1 }) } : source;
}

function VideoReview({ review, index, copy, playing, onPlay, onStop }: { review: LandingReviewsCopy["videos"][number]; index: number; copy: LandingReviewsCopy; playing: boolean; onPlay: () => void; onStop: () => void }) {
  const element = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);
  const reduceMotion = useReducedMotion();
  const source = videoSource(review.url);
  useEffect(() => {
    if (!playing || !element.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry && !entry.isIntersecting) onStop(); }, { threshold: 0 });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [playing, onStop]);
  return (
    <article ref={element} {...editableItem("page.reviews.videos", index, "Video review")} className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative aspect-video overflow-hidden bg-muted">
        <AnimatePresence initial={false} mode="wait">
          {playing && source && !failed ? (
            <motion.div key="video" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="absolute inset-0">
              {source.kind === "youtube" ? (
                <iframe src={source.url} title={review.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="h-full w-full border-0" />
              ) : (
                <video src={source.url} poster={review.poster} controls autoPlay playsInline preload="metadata" aria-label={review.title} onError={() => setFailed(true)} className="h-full w-full object-contain">
                  {review.captionsUrl && <track kind="captions" src={review.captionsUrl} srcLang={review.captionsLanguage ?? "en"} label="Captions" default />}
                </video>
              )}
            </motion.div>
          ) : (
            <motion.div key="poster" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="absolute inset-0">
              <SafeImage src={review.poster} alt="" className="h-full w-full" />
              <div aria-hidden="true" className="absolute inset-0 bg-black/25" />
              <button type="button" disabled={!source || failed} onClick={onPlay} aria-label={`${source ? copy.playLabel : copy.videoPlaceholder}: ${review.title}`} className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-default">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/40 bg-black/20 backdrop-blur-sm"><Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" /></span>
                <span className="rounded-full bg-black/50 px-3 py-1.5 text-xs font-medium">{failed ? copy.videoError : source ? copy.playLabel : copy.videoPlaceholder}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="space-y-2 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><p {...editable(`page.reviews.videos.${index}.author`)} className="text-xs text-muted-foreground">{review.author}</p>{review.sample && <span className="rounded-full bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">{copy.sampleLabel}</span>}</div>
        <h4 {...editable(`page.reviews.videos.${index}.title`)} className="text-sm font-semibold leading-relaxed">{review.title}</h4>
        {review.transcript && <details className="pt-1 text-sm text-muted-foreground"><summary className="cursor-pointer">Transcript</summary><p className="mt-2 whitespace-pre-line leading-relaxed">{review.transcript}</p></details>}
      </div>
    </article>
  );
}

export function LandingReviews({ copy }: { copy: LandingReviewsCopy }) {
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  if (!copy.text.length && !copy.videos.length) return null;
  return (
    <section aria-labelledby="landing-reviews-title" className="space-y-10">
      <Reveal className="mx-auto max-w-2xl text-center">
        <p {...editable("page.reviews.eyebrow")} className="text-xs font-medium uppercase tracking-[0.15em] text-primary">{copy.eyebrow}</p>
        <h2 id="landing-reviews-title" {...editable("page.reviews.title")} className="mt-3 text-3xl font-semibold leading-snug tracking-tight sm:text-4xl">{copy.title}</h2>
        <p {...editable("page.reviews.intro", { multiline: true })} className="mt-4 text-sm leading-relaxed text-muted-foreground">{copy.intro}</p>
      </Reveal>
      {copy.videos.length > 0 && <ReviewSlider title={copy.videoTitle} titleProps={editable("page.reviews.videoTitle")} columns={2} previous={copy.previousLabel} next={copy.nextLabel} items={copy.videos.map((review, index) => ({ id: review.id, content: <VideoReview review={review} index={index} copy={copy} playing={activeVideo === review.id} onPlay={() => setActiveVideo(review.id)} onStop={() => setActiveVideo((current) => current === review.id ? null : current)} /> }))} />}
      {copy.text.length > 0 && <ReviewSlider title={copy.textTitle} titleProps={editable("page.reviews.textTitle")} previous={copy.previousLabel} next={copy.nextLabel} items={copy.text.map((review, index) => ({ id: review.id, content: <article {...editableItem("page.reviews.text", index, "Review")} className="flex h-full flex-col rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center justify-between gap-3"><span className="flex gap-1" aria-label={`${review.rating} / 5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-3.5 w-3.5 ${i < Math.round(Math.max(0, Math.min(5, review.rating))) ? "fill-primary text-primary" : "text-border"}`} aria-hidden="true" />)}</span><Quote className="h-5 w-5 text-primary/30" aria-hidden="true" /></div>
        <blockquote {...editable(`page.reviews.text.${index}.quote`, { multiline: true })} className="mb-6 mt-5 flex-1 text-sm leading-relaxed">{review.quote}</blockquote>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4"><p {...editable(`page.reviews.text.${index}.author`)} className="text-xs font-medium">{review.author}</p>{review.sample && <span className="rounded-full bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">{copy.sampleLabel}</span>}</div>
      </article> }))} />}
    </section>
  );
}

export type VideoSource = { kind: "youtube"; id: string } | { kind: "file"; url: string };

const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com"];

/** Accepts YouTube watch, share, shorts and embed links, or a directly hosted .mp4, .webm or .ogv file. */
export function parseVideo(url: string | undefined): VideoSource | null {
  if (!url?.trim()) return null;
  try {
    const parsed = new URL(url, "https://store.example");
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (YOUTUBE_HOSTS.includes(parsed.hostname)) {
      const id = parsed.hostname === "youtu.be" ? parsed.pathname.slice(1) : parsed.searchParams.get("v") ?? parsed.pathname.split("/").filter(Boolean).at(-1);
      return id && /^[\w-]{11}$/.test(id) ? { kind: "youtube", id } : null;
    }
    return /\.(mp4|webm|ogv)$/i.test(parsed.pathname) ? { kind: "file", url } : null;
  } catch {
    return null;
  }
}

/** Privacy-enhanced YouTube embed URL. */
export function youtubeEmbed(id: string, options: Record<string, string | number> = {}) {
  const params = new URLSearchParams({ rel: "0", ...Object.fromEntries(Object.entries(options).map(([key, value]) => [key, String(value)])) });
  return `https://www.youtube-nocookie.com/embed/${id}?${params}`;
}

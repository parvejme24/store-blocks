import { Facebook, Instagram, Youtube } from "lucide-react";
import { cn } from "@/lib/utils";
import { SOCIAL_LINKS, type SocialNetwork } from "@/config/store-info";

/** TikTok mark (Simple Icons, CC0). */
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

/** X (Twitter) mark (Simple Icons, CC0). */
function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

const NETWORKS: Record<SocialNetwork, { label: string; Icon: (props: { className?: string }) => React.ReactNode; hover: string }> = {
  facebook: { label: "Facebook", Icon: Facebook, hover: "hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white" },
  instagram: {
    label: "Instagram",
    Icon: Instagram,
    hover: "hover:border-transparent hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:text-white"
  },
  youtube: { label: "YouTube", Icon: Youtube, hover: "hover:border-[#FF0000] hover:bg-[#FF0000] hover:text-white" },
  tiktok: { label: "TikTok", Icon: TikTokIcon, hover: "hover:border-[#111] hover:bg-[#111] hover:text-white" },
  x: { label: "X (Twitter)", Icon: XIcon, hover: "hover:border-[#111] hover:bg-[#111] hover:text-white" }
};

/** Round social icons for the footer. Links come from src/config/store-info.json; empty URLs are skipped. */
export function SocialIcons({ className, links: configuredLinks = SOCIAL_LINKS }: { className?: string; links?: { network: SocialNetwork; url: string }[] }) {
  const links = configuredLinks.filter((link) => link.url.trim() !== "");
  if (links.length === 0) return null;

  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label="Follow us">
      {links.map(({ network, url }) => {
        const { label, Icon, hover } = NETWORKS[network];
        return (
          <li key={network}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${label} (opens in a new tab)`}
              title={label}
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none",
                hover
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

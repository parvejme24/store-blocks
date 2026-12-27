"use client";

import Script from "next/script";

/**
 * Optional Facebook / Meta Pixel script loader for storefronts.
 * Renders nothing unless a valid numeric Pixel ID is passed or configured
 * via NEXT_PUBLIC_META_PIXEL_ID.
 */
export function MetaPixelScript({ pixelId }: { pixelId?: string | null }) {
  const resolvedId = (pixelId ?? process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").trim();
  if (!/^\d{10,20}$/.test(resolvedId)) return null;

  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${resolvedId}');
          fbq('track', 'PageView');
        `}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${resolvedId}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  );
}

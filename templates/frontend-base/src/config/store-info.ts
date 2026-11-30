import storeInfo from "./store-info.json";

/** Edit store-info.json to update contact details across all store themes. */
export const STORE_CONTACT = storeInfo.contact;
export const CONTACT_FAQS = storeInfo.faqs;
export const CONTACT_MAP_URL = STORE_CONTACT.mapsUrl.trim() ||
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(STORE_CONTACT.address)}`;

export type SocialNetwork = keyof typeof storeInfo.socialLinks;

/** Empty URLs hide the corresponding social icon. */
export const SOCIAL_LINKS = (Object.keys(storeInfo.socialLinks) as SocialNetwork[]).map((network) => ({
  network,
  url: storeInfo.socialLinks[network]
}));

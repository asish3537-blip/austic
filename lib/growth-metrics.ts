export const growthEvents = ["visit","download_click","pwa_install"] as const;
export const growthChannels = ["search","instagram","facebook","youtube","whatsapp","email","direct","referral"] as const;
export type GrowthChannel = (typeof growthChannels)[number];

export function growthChannel(page: URL, referrer: string): GrowthChannel {
  const source = page.searchParams.get("utm_source")?.toLowerCase();
  if (source && growthChannels.includes(source as GrowthChannel)) return source as GrowthChannel;
  if (!referrer) return "direct";
  try {
    const ref = new URL(referrer);
    if (ref.origin === page.origin) return "direct";
    const host = ref.hostname.toLowerCase();
    if (/^(?:[a-z]+\.)?google\.(?:com|co\.in|in)$/.test(host) || /(^|\.)bing\.com$|(^|\.)duckduckgo\.com$/.test(host)) return "search";
    if (/(^|\.)instagram\.com$/.test(host)) return "instagram";
    if (/(^|\.)facebook\.com$|(^|\.)fb\.com$/.test(host)) return "facebook";
    if (/(^|\.)youtube\.com$|^youtu\.be$/.test(host)) return "youtube";
    return "referral";
  } catch { return "direct"; }
}

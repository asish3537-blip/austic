import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export function GET() {
  const manifest: MetadataRoute.Manifest = {
    id: "/scoofoo",
    name: "ScooFoo by Paustik",
    short_name: "ScooFoo",
    start_url: "/scoofoo/app",
    scope: "/scoofoo",
    display: "standalone",
    background_color: "#f1faf7",
    theme_color: "#193d50",
    icons: [
      { src: "/icons/scoofoo-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/scoofoo-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}

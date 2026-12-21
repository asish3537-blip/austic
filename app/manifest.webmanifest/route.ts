import { androidDownload } from "@/lib/android-download";
import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export function GET() {
  const manifest: MetadataRoute.Manifest = {
    // Preserve the identity used by earlier installations when id was omitted.
    id: "/app-demo?source=install",
    name: "Paustik · Home-style meals",
    short_name: "Paustik",
    description: "Find nearby mother-led kitchens, choose home-style meals and follow local delivery.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    related_applications: [
      { platform: "play", id: "in.paustik.mobile.website", url: "https://paustik.in" + androidDownload },
      { platform: "play", id: "in.paustik.mobile.web", url: "https://paustik.in/downloads/Paustik-2.0.5-Android.apk" },
      { platform: "webapp", url: "https://paustik.in/manifest.webmanifest" },
    ],
    background_color: "#fff8ed",
    theme_color: "#b52c2e",
    categories: ["food", "lifestyle", "shopping"],
    icons: [
      { src: "/icons/pausstik-app-192.png?v=6", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/pausstik-app-512.png?v=6", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/pausstik-maskable-512.png?v=6", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Open Paustik", short_name: "My app", url: "/app" },
      { name: "Help and guides", short_name: "Help", url: "/help" },
      { name: "Paustik website", short_name: "Website", url: "/" },
    ],
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}

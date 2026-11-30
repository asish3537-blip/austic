import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  manifest: "/scoofoo/manifest.webmanifest",
  icons: { icon: "/icons/scoofoo-192.png", apple: "/icons/scoofoo-192.png" },
  appleWebApp: { capable: true, title: "ScooFoo" },
};
export const viewport: Viewport = { themeColor: "#193d50", viewportFit: "cover" };

export default function ScoofooLayout({ children }: { children: React.ReactNode }) {
  return children;
}

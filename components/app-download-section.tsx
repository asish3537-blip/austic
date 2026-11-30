import { AndroidApkDownload } from "@/components/android-apk-download";
import Image from "next/image";
import { OpenPaustikAppLink } from "@/components/open-paustik-app-link";
import { PwaInstallButton } from "@/components/pwa-runtime";
import { UiText } from "@/components/ui-language";
import "./app-download-section.css";

export function AppDownloadSection({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? "h1" : "h2";

  return (
    <section className="app-download-section" id="download" aria-labelledby="app-download-title" tabIndex={-1}>
      <div className="app-download-card">
        <Heading id="app-download-title">Paustik</Heading>
        <div className="app-download-options">
          <div className="app-download-qr">
            <Image src="/assets/app-install-qr.png" width={176} height={176} alt="QR code opening paustik.in/install"/>
            <span><UiText text="Scan to get the app."/></span>
          </div>
          <div className="app-download-actions">
            <PwaInstallButton/><AndroidApkDownload/>
            <OpenPaustikAppLink className="app-download-account" href="/app?from=download"/>
          </div>
        </div>
      </div>
    </section>
  );
}

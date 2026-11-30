import Image from "next/image";
import Link from "next/link";
import { PwaInstallButton } from "@/components/pwa-runtime";
import { UiText } from "@/components/ui-language";
import packageInfo from "@/package.json";
import "./app-download-section.css";

export function AppDownloadSection({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? "h1" : "h2";

  return (
    <section className="app-download-section" id="download" aria-labelledby="app-download-title" tabIndex={-1}>
      <div className="app-download-card">
        <div className="app-download-intro">
          <Image className="app-download-brand" src="/assets/paustik-green-k-wordmark.png" alt="Paustik" width={140} height={68}/>
          <Heading id="app-download-title">
            <UiText text="Your everyday comfort,"/>{" "}<em><UiText text="wherever you are."/></em>
          </Heading>
          <p><UiText text="Find nearby Mother Kitchens, choose your meals and follow every order."/></p>
        </div>
        <div className="app-download-options">
          <div className="app-download-qr">
            <Image src="/assets/app-install-qr.png" width={176} height={176} alt="QR code opening paustik.in/install"/>
            <span><UiText text="Scan to get the app."/></span>
          </div>
          <div className="app-download-actions">
            <a className="app-download-primary" href="/downloads/Paustik-2.0.0-test4.apk" download>
              <UiText text="Download Android app"/>
            </a>
            <p className="app-download-version"><UiText text="Android 2.0.0 Test · Android 7 or newer."/></p>
            <Link className="app-download-account" href="/app?from=download"><UiText text="Open web app"/></Link>
            <details className="app-download-help">
              <summary><UiText text="Install options"/></summary>
              <p><UiText text="Testing build · Test payments only. This download does not update the PhonePe version."/></p>
              <p><UiText text="Open the downloaded APK and tap Update. Your existing app data is kept. Android may ask you to allow installs from your browser."/></p>
              <p><UiText text="Paustik web app"/> · v{packageInfo.version}</p>
              <PwaInstallButton/>
              <a className="app-download-previous" href="/downloads/Paustik-1.4.1.apk" download>
                <UiText text="Previous Android release"/> · v1.4.1
              </a>
            </details>
          </div>
        </div>
      </div>
    </section>
  );
}

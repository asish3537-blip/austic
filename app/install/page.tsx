import Link from "next/link";
import { PhonePeAppstoreOption } from "@/components/phonepe-appstore-option";
import { PwaInstallButton } from "@/components/pwa-runtime";
import { UiText } from "@/components/ui-language";
import packageInfo from "@/package.json";

export default function InstallPage() {
  return <main className="entry-card">
    <h1><UiText text="Download the app"/></h1>
    <h2><UiText text="Paustik web app"/> · v{packageInfo.version}</h2>
    <PwaInstallButton/>
    <h2>Android · v2.0.0-test1</h2>
    <p><UiText text="Testing build · Test payments only. This download does not update the PhonePe version."/></p>
    <p><UiText text="Download the installer and open it on your phone. Requires Android 7 or newer."/></p>
    <a className="button" href="/downloads/Paustik-2.0.0-test1.apk" download><UiText text="Download Android testing app · v2.0.0-test1"/></a>
    <p><UiText text="Open the downloaded APK and tap Update. Your existing app data is kept. Android may ask you to allow installs from your browser."/></p>
    <details><summary><UiText text="Previous Android release"/> · v1.4.1</summary><a href="/downloads/Paustik-1.4.1.apk" download>Android v1.4.1</a></details>
    <PhonePeAppstoreOption/>
    <p className="entry-links"><Link href="/sign-in"><UiText text="Sign in"/></Link> · <Link href="/sign-up"><UiText text="Create your account"/></Link></p>
  </main>;
}

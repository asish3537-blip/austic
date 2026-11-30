import Link from "next/link";
import { PhonePeAppstoreOption } from "@/components/phonepe-appstore-option";
import { PwaInstallButton } from "@/components/pwa-runtime";
import { UiText } from "@/components/ui-language";
import { version } from "@/package.json";

export default function InstallPage() {
  return <main className="entry-card">
    <h1><UiText text="Download the app"/></h1>
    <h2><UiText text="Paustik web app"/> · v{version}</h2>
    <PwaInstallButton/>
    <h2>Android APK</h2>
    <p><UiText text="Download the installer and open it on your phone. Requires Android 7 or newer."/></p>
    <a className="button" href="/downloads/Paustik-1.4.1.apk" download><UiText text="Download Android app · v1.4.1"/></a>
    <PhonePeAppstoreOption/>
    <p className="entry-links"><Link href="/sign-in"><UiText text="Sign in"/></Link> · <Link href="/sign-up"><UiText text="Create your account"/></Link></p>
  </main>;
}

import { UiText } from "@/components/ui-language";

export function AndroidApkDownload() {
  return (
    <div className="android-apk-download">
      <a className="button button-light" href="/downloads/Paustik-2.0.4-Android.apk" download>
        <UiText text="Download Paustik for Android"/>
      </a>
      <small>
        <UiText text="Version 2.0.4 · Android · Fresh install"/>
      </small>
      <small>
        <UiText text="Installs as a separate app. Open the downloaded file, tap Install, and sign in again."/>
      </small>
    </div>
  );
}

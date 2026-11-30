import { UiText } from "@/components/ui-language";

export function AndroidApkDownload() {
  return (
    <div className="android-apk-download">
      <a className="button button-light" href="/downloads/Paustik-2.0.2-Android.apk" download>
        <UiText text="Download Paustik for Android"/>
      </a>
      <small>
        <UiText text="Version 2.0.2 · Android only"/>
      </small>
      <small>
        <UiText text="Open the downloaded file and tap Install or Update."/>
      </small>
    </div>
  );
}

import { UiText } from "@/components/ui-language";

export function AndroidApkDownload() {
  return (
    <div className="android-apk-download">
      <a className="button button-light" href="/downloads/Paustik-2.0.1-Test.apk" download>
        <UiText text="Download Paustik for Android"/>
      </a>
      <small style={{ display: "block" }}>
        <UiText text="Paustik Test 2.0.1 · Android only"/>
      </small>
      <small style={{ display: "block" }}>
        <UiText text="After downloading, open the APK and tap Install. If Paustik Test is already on your device, open it from your app drawer."/>
      </small>
    </div>
  );
}

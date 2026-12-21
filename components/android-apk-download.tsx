import { androidDownload, androidVersion, webVersion } from "@/lib/android-download";
import { UiText } from "@/components/ui-language";

export function AndroidApkDownload() {
  return (
    <div className="android-apk-download">
      <a className="button button-light" href={androidDownload} download>
        <UiText text="Download Paustik for Android"/>
      </a>
      <small>
        <UiText text="Android installer"/> {androidVersion} · <UiText text="Web release"/> {webVersion}
      </small>
      <small>
        <UiText text="Installs as a separate app. Open the downloaded file, tap Install, and sign in again."/>
      </small>
    </div>
  );
}

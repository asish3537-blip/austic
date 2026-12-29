import { androidDownload, androidVersion, webVersion } from "@/lib/android-download";
import { UiText } from "@/components/ui-language";

export function AndroidApkDownload() {
  return (
    <div className="android-apk-download">
      <a className="button button-light" href={androidDownload} download>
        <UiText text="Download official Android app"/>
      </a>
      <small>
        <UiText text="Android installer"/> {androidVersion} · <UiText text="Web release"/> {webVersion}
      </small>
      <small>
        <UiText text="Open the downloaded file and tap Install or Update. Sign in if prompted."/>
      </small>
    </div>
  );
}

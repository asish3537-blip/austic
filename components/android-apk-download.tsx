import { androidDownload, androidVersion, webVersion, androidTestDownload, androidTestVersion, androidTestBuild } from "@/lib/android-download";
import { UiText } from "@/components/ui-language";

export function AndroidApkDownload() {
  return (
    <>
    <div className="android-apk-download" id="android-test-download">
      <a className="button button-light" href={androidTestDownload} download>
        <UiText text="Download {version} Test APK" values={{version:androidTestVersion}}/>
      </a>
      <small><UiText text="Android test installer"/> {androidTestVersion} · <UiText text="Build"/> {androidTestBuild}</small>
      <small><UiText text="Testing only. Installs separately; avoid real orders and payments."/></small>
    </div>
    <div className="android-apk-download">
      <a className="button button-light" href={androidDownload} download>
        <UiText text="Download official Android app"/>
      </a>
      <small>
        <UiText text="Android installer"/> {androidVersion} · <UiText text="Web release"/> {webVersion}
      </small>
      <small>
        <UiText text="Installs as a separate app. Open the downloaded file, tap Install, and sign in again."/>
      </small>
    </div>
    </>
  );
}

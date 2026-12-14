#!/usr/bin/env bash
set -euo pipefail
pkg=in.paustik.mobile.web
if adb shell pm path "$pkg" | grep -q package:; then echo "Expected a clean device"; exit 1; fi
old=public/downloads/Paustik-2.0.4-Android.apk
new=public/downloads/Paustik-2.0.5-Android.apk
tools="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
if test -f "$old"; then
  "$tools/aapt" dump badging "$old" | grep '^package:'
  "$tools/apksigner" verify --print-certs "$old" | grep 'certificate SHA-256'
  adb install "$old"
  adb install -r "$old"
fi
adb install "$new"
adb install -r "$new"
adb shell pm list packages | grep paustik
adb shell am set-debug-app --persistent com.android.chrome
adb shell 'echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell am force-stop com.android.chrome
adb shell dumpsys package "$pkg" | grep -F 'versionName=2.0.5'
sleep 6
adb shell pm list packages | grep -E 'paustik|chrome|browser'
adb shell dumpsys package "$pkg" | grep -Ei 'LauncherActivity|User 0:|enabled=|suspended|quarantin|hidden' || true
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$pkg"
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$pkg/com.google.androidbrowserhelper.trusted.LauncherActivity"
sleep 5
adb shell dumpsys activity activities | grep -E 'topResumedActivity|mResumedActivity' || true
adb logcat -d -s AndroidRuntime:E | tail -30
trap 'adb exec-out screencap -p > launch-final.png' EXIT
for i in {1..8}; do
  sleep 3
  adb shell uiautomator dump /sdcard/launch.xml || continue
  adb exec-out cat /sdcard/launch.xml > launch.xml || continue
  grep -oE '(text|content-desc)="[^"]+"' launch.xml | head -25 || true
  if grep -qi 'password="true"' launch.xml; then echo 'App opened login before homepage'; exit 1; fi
  if grep -qi 'Create your account' launch.xml && grep -qi 'Sign in' launch.xml && grep -qi 'In every meal' launch.xml; then
    if grep -Eq 'id/(url_bar|custom_tabs_toolbar|location_bar|close_button)' launch.xml; then exit 1; fi
    adb exec-out screencap -p > launch-home.png
    adb shell input swipe 340 950 340 230 500
    sleep 2
    adb shell uiautomator dump /sdcard/sections.xml
    adb exec-out cat /sdcard/sections.xml > sections.xml
    grep -qi 'ASAP Delivery' sections.xml
    exit 0
  fi
done
echo 'Full-screen homepage was not verified'
exit 1

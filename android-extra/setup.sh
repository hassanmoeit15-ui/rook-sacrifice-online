#!/bin/sh
# run after "npx cap add android": fullscreen + landscape
set -e
cp android-extra/*.java android/app/src/main/java/com/rooksacrifice/online/
sed -i 's/android:name=".MainActivity"/android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"/' android/app/src/main/AndroidManifest.xml
sed -i 's#<application#<uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <application#' android/app/src/main/AndroidManifest.xml
grep -q RECORD_AUDIO android/app/src/main/AndroidManifest.xml
# local network play talks plain ws:// to the host's phone
sed -i 's#<application#<application android:usesCleartextTraffic="true"#' android/app/src/main/AndroidManifest.xml
grep -q usesCleartextTraffic android/app/src/main/AndroidManifest.xml
grep -q sensorLandscape android/app/src/main/AndroidManifest.xml

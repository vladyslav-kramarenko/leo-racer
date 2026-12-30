# Leo Racer — Android alpha

Separate Android branch; existing web deployment remains on main. The debug app
bundles the same Three.js game locally and does not need a developer account,
Cloudflare, or a connection. AI is explicitly disabled. No analytics or ads
are added. The manifest removes INTERNET permission and disables backups.
No publishing or release signing is configured.

## Build
Use Node 24, JDK 21, Android SDK 36, Python 3 and Pillow.
From repository root:
```sh
npm ci
python3 -m pip install pillow
bash mobile/android/prepare.sh
cd mobile/android/android
./gradlew assembleDebug
```

APK: mobile/android/android/app/build/outputs/apk/debug/app-debug.apk.
The Android project is generated from pinned Capacitor packages; the wrapper,
web output and APK are not committed. To develop interactively, open the
generated mobile/android/android directory in Android Studio.

GitHub Actions: Android alpha → latest successful run → Artifacts →
leo-racer-android-debug. Download and unzip; install APK on a trusted test
device. The debug key on hosted runners can change between builds; uninstall
the previous debug APK if Android refuses an update (local drawings will be
lost). No Google Play account is needed for this test.

## Physical device acceptance checklist
- Install and cold start in airplane mode. All six worlds and sounds load.
- Check touch braking, horn, tilt in both landscape orientations, autopilot.
- Parent Menu, change worlds, recenter tilt, timer, restart.
- Open photo picker, import a drawing, relaunch; verify persistence.
- Background/foreground, screen lock, rotate, test audio and no stuck input.
- Check diagnostics FPS and temperature after 10–15 minutes.
- Try USB/Bluetooth controller separately. Physical wheel compatibility
  depends on Android/WebView and is not promised.
- Ensure the system back gesture can exit and no unexpected data is sent.

Application ID: info.kramarenko.leoracer. Debug builds are for testing only.
Before Google Play: confirm ID, stable signing, API requirements, children’s
privacy / Families policy, parental gate, icons and screenshots, and test on
phones/tablets. No store submission is authorized by this branch.

## Performance checks on older phones
Open Parents (hold 2s) → Diagnostics → Show FPS → On, then Resume.
The compact counter reports actual frame cadence approximately once a second,
persists across worlds and relaunches, and defaults to Off. For deeper analysis,
the separate Overlay shows resolution, draw calls and triangle count.
Compare each world at the same traffic setting after several minutes of play;
30 FPS is a useful initial target on older devices. No readings are uploaded.

## DEV sync — 2026-12-30
The Android alpha now includes DEV 82e37ed (including the horizontal red/yellow/green startup signal on first drive, world changes and parent restart). The optional FPS badge sits below Parents so the signal and gear badge remain unobstructed. Android remains offline, uses the existing app ID, and does not include unmerged DEV experiments.

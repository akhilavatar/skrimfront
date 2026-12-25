# SkrimChat phone apps (Capacitor) — Skrim Rail round 13

This folder wraps the web app for Android and iOS. It is **not** part of the
web Docker build: the web app only gained `@capacitor/core` (a small library
that does nothing in a browser). Everything native lives here.

Nothing here was run on Claude's computer. You need a computer with Node 20+,
Android Studio (for Android) and, for iOS, a Mac with Xcode.

## 1. Build the web app for the phone

The phone app can't use "same address as the page" for the server, so these
must be set when building (in the folder above, `skrimfront/`):

```
VITE_SIGNALING_URL=https://your-server.example   # SkrimChat's server, https
VITE_PUBLIC_WEB_URL=https://your-web.example     # used in share links
VITE_RAIL_ENABLED=true
npm install
npm run build:web
```

On the server, add the phone apps' own page addresses to `ALLOWED_ORIGINS`:
`https://localhost` (Android) and `capacitor://localhost` (iOS).

## 2. First time: make the Android and iOS projects

```
cd native
npm install
npm run copy
npx cap add android
npx cap add ios          # on a Mac
```

This makes `native/android/` and `native/ios/`. Commit them once they work.

## 3. Permissions (Skrim Rail's background sharing)

### Android: `native/android/app/src/main/AndroidManifest.xml`

Inside `<manifest>`:

```xml
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-feature android:name="android.hardware.location.gps" android:required="false" />
```

Do **not** add `ACCESS_BACKGROUND_LOCATION`: sharing always starts from a tap
in the app and runs as a foreground service with a notification, which
Android counts as "while using the app". That keeps the Play Store review
simple (no background-location declaration needed).

### iOS: `native/ios/App/App/Info.plist`

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Skrim Rail uses your location while you share where your train is, so other riders can see it. You can stop at any time.</string>
<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>Skrim Rail keeps sharing your train's place with the screen off until you reach your station or stop sharing.</string>
<key>UIBackgroundModes</key>
<array>
  <string>location</string>
</array>
```

## 4. Every time the web app changes

```
cd .. && npm run build:web && cd native
npm run sync
npm run android      # opens Android Studio; press Run
npm run ios          # opens Xcode; press Run
```

## What the app does differently from the web

- "I'm on this train" uses the background location plugin
  (`@capacitor-community/background-geolocation`), so sharing carries on with
  the screen off. Android shows a notification the whole time ("Skrim Rail is
  sharing"); iOS shows the blue location bar.
- Journeys are marked `android` or `ios` on the server.
- Share links use `VITE_PUBLIC_WEB_URL`, so they open for friends on the web.

## Later rounds

- Round 14 (done): the Android phone-tower plugin, `native/plugins/skrim-rail-cells`
  (Java, reads the tower the phone is on with Android's TelephonyManager). It is
  already in `native/package.json`; `npm install` and `npm run sync` pick it up.
  It needs no extra permission beyond ACCESS_FINE_LOCATION above. When no GPS
  place has come for 90 seconds, the app sends the tower once a minute and the
  server turns it into a rough place ("rough place from phone towers"). The
  server needs the tower list loaded (skrimback tools/rail-import/README.md,
  section 4), otherwise tower places are simply dropped. iPhones don't let apps
  read the tower, so this is Android only.
- Round 16 (done): push notifications (`@capacitor/push-notifications`, already in
  `native/package.json`) through Firebase Cloud Messaging, and the store
  checklist: see `native/STORE-CHECKLIST.md`.

# SkrimChat phone apps: push setup and store checklist (Skrim Rail round 16)

Nothing here was done on Claude's side. These are the steps on your computer
and in the Google, Apple and Firebase consoles.

## 1. Pushes (Firebase Cloud Messaging)

1. Make a Firebase project (console.firebase.google.com), free plan is enough.
2. Android: add an Android app with package `com.skrimchat.app`, download
   `google-services.json` and put it in `native/android/app/`.
3. iOS: add an iOS app with bundle id `com.skrimchat.app`, download
   `GoogleService-Info.plist` and add it to `native/ios/App/App/` in Xcode.
   In the Apple Developer site, make an APNs key and upload it in Firebase
   (Project settings > Cloud Messaging > Apple app configuration). In Xcode,
   turn on Push Notifications and Background Modes > Remote notifications.
   Follow Capacitor's push-notifications plugin guide for the AppDelegate lines.
4. Server: Project settings > Service accounts > Generate new private key.
   From that JSON put `project_id`, `client_email` and `private_key` into
   skrimback's `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`. Keep the
   key secret (never commit it).
5. `cd native && npm install && npm run sync`, then run the app, sign in, and
   allow notifications. `GET /push/native-status` should show `phones: 1`.

What gets a phone push: the same things that get a web push today (only when
the person isn't online in the app), including Skrim Rail's "running late"
and "close to your station". Tapping a Skrim Rail push opens its train.

## 2. Icons and splash screen

Put a 1024×1024 icon and a 2732×2732 splash in `native/assets/` and run
`npx @capacitor/assets generate` in `native/`.

## 3. Google Play (Android)

- Developer account (one-time fee), app name and store listing.
- **Account deletion**: Play requires a way to delete the account inside the
  app and a web page for it. I couldn't find an account-deletion screen in
  SkrimChat; this needs adding before release (your decision; it deletes user
  data, so I haven't built it).
- Privacy policy URL (must mention location sharing in Skrim Rail).
- Data safety form: Location (precise), collected, shared with no one, used for
  app functionality, optional, can be deleted (Skrim Rail "Delete my data").
- Location: the app uses foreground-service location started by a tap, so no
  background-location declaration is needed (don't add ACCESS_BACKGROUND_LOCATION).
  Play may still ask for a short video showing the "I'm on this train" flow
  and its notification.
- Foreground service type "location" declaration (Android 14+): explain it's
  for sharing the train's place while the rider chose to share.
- Content rating: SkrimChat is 18+ (as the web app).

## 4. App Store (iOS)

- Apple Developer Program (yearly fee).
- **Account deletion** inside the app is required here too (same as above).
- **Sign in with Apple** is required if the app offers another sign-in like
  Google; check which sign-ins SkrimChat offers in the phone app.
- Location usage texts are in native/README.md. Apple reviews background
  location closely: the review notes should say sharing only runs after the
  rider taps "I'm on this train" and stops at their station.
- Privacy "nutrition label": precise location, linked to the account, used
  for app functionality, not for tracking.
- Age rating 18+.

## 5. Before release

- Native-speaker check of Hindi, Telugu, Tamil and Kannada text.
- A lawyer's read of the Skrim Rail sharing consent text (it now mentions
  background sharing in the app).
- Test on a cheap Android phone with battery saver on (background location
  can be stopped by some phone makers; the "dontkillmyapp" list helps).

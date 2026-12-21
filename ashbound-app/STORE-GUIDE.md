# Putting Ashbound on the App Store and Google Play

This folder is the phone app version of the game. It wraps the web game (`../ashbound`) in a native shell with
[Capacitor](https://capacitorjs.com) 8.6.2, so the same code runs as an iPhone/iPad app and an Android app.
Everything Claude could do from a cloud session is done. The steps below need your own accounts, devices and
payment details, so only you can do them.

## What's ready

- `android/` – the Android Studio project (package `com.dougthomson.ashbound`, version 4.4, build 44): landscape only,
  full screen, keeps the screen awake, game icon and splash screens at every density.
- `ios/` – the Xcode project (bundle id `com.dougthomson.ashbound`, version 4.4, build 44): landscape only, full screen,
  no status bar, keeps the screen awake, 1024 px icon and splash, export-compliance answer set (standard encryption only).
- `store/` – store artwork: `icon-1024.png` (App Store), `play-icon-512.png` and `play-feature-1024x500.png` (Google Play),
  and `screenshots/` for iPhone 6.9" (2868×1320), iPad 13" (2752×2064) and Google Play (1920×1080).
  These are starter shots rendered headless; for sharper ones, play on your iPhone/iPad, open Photo mode and
  SNAP — real-device shots look better and are exactly the right size for that device.
- `store/LISTING.md` – the name, subtitle, description, keywords and the answers for the age-rating and privacy forms.
- A privacy policy page: `https://dug-t.github.io/Dug-T/ashbound/privacy.html` (both stores require a privacy URL).
- Scripts: `npm run build` (copy the game into `www/`), `npm run sync` (build + copy into both native projects),
  `npm run icons` (redraw icons and splash), `node scripts/store-shots.mjs` (re-render the screenshots).

To change the app id (it must be unique and can never change after you publish), edit `appId` in `capacitor.config.json`
and the package/bundle id in both projects before your first upload.

## Before you start: decisions

1. **The name.** Several other games already use "Ashbound" (for example *Ashbound: Crown of Sin* on Steam and *Ashbound
   Expanse*). App Store names must be unique, so list it as **Ashbound: Survive the Eruption**, and do a quick trademark
   search (UK IPO, and USPTO if you'll sell in the US) before paying for anything.
2. **The free web version.** The game is also free on GitHub Pages. You can keep it as a free demo, take it down, or
   keep it as is; it's your choice, but people may not pay £5.99 for something they can play free in Safari.
3. **The multiplayer server.** Online play currently uses the free public PeerJS service to introduce players to each
   other. It has no uptime guarantee, which matters for a paid game. For release, run your own PeerServer
   (the open-source `peer` package; any small host such as Render, Fly.io or a £5/month VPS will do) and build the app
   with it: `PEER_HOST=peer.yourdomain.com npm run sync`. Game data still goes player to player; the server only
   introduces them.

## Costs

| | Apple | Google |
|---|---|---|
| Developer account | Apple Developer Program, about £79 a year | Google Play Console, $25 once |
| Store's cut of each sale | 15% if you join the App Store Small Business Program (under $1M a year), otherwise 30% | 15% on the first $1M a year |
| UK VAT | Included in the price; Apple collects and pays it | Included in the price; Google collects and pays it |

At £5.99 you'll receive roughly £4.20 per sale after VAT and the 15% commission (it varies slightly by country).

## iPhone and iPad (App Store)

You need a Mac with Xcode, or a cloud Mac build service (Codemagic, Bitrise, or GitHub Actions macOS runners) if you
don't have one.

1. Join the **Apple Developer Program** at developer.apple.com (as an individual: your name shows as the seller).
2. In **App Store Connect** → Agreements, Tax, and Banking: accept the **Paid Apps** agreement and add your bank and tax
   details. Paid apps can't go on sale until this is done.
3. On the Mac: `cd ashbound-app && npm install && npm run sync && npx cap open ios`. In Xcode, select the App target →
   Signing & Capabilities → tick *Automatically manage signing* and pick your team.
4. Plug in your iPhone and press Run to try it on a real device. Check sound, voices, controls and multiplayer.
5. Product → Archive, then Distribute App → App Store Connect. The build appears in App Store Connect after processing.
6. In App Store Connect create the app (name, primary language English (UK), bundle id, SKU such as `ASHBOUND1`). Then:
   - **Pricing**: choose the **£5.99** price point (UK base price; other countries are set automatically).
   - **App Privacy**: "Data Not Collected" (see LISTING.md).
   - **Age Rating**: fill in the questionnaire with the answers in LISTING.md (expect 9+).
   - **Screenshots**: upload `store/screenshots/iphone-*.jpg` and `ipad-*.jpg`; icon comes from the build.
   - Description, keywords, support URL and privacy URL from LISTING.md.
7. Test with **TestFlight** (friends can join by link), then **Submit for Review**. Reviews usually take a day or two.

## Android (Google Play)

You need Android Studio (Windows, Mac or Linux).

1. Create a **Google Play Console** account ($25). Verify your identity, and set up a **payments profile** so you can
   sell paid apps.
2. `cd ashbound-app && npm install && npm run sync && npx cap open android`. In Android Studio:
   Build → Generate Signed Bundle / APK → Android App Bundle → create an upload key (keep the .jks file and passwords
   somewhere safe; you need them for every update). Enroll in **Play App Signing** when asked.
3. Try it on a phone first: Run with your Android phone plugged in (USB debugging on).
4. In Play Console create the app, set it as **Paid**, price **£5.99**, and fill in the store listing, content rating
   (IARC questionnaire), data safety form, target audience and the privacy URL from LISTING.md.
5. **New personal accounts must run a closed test first**: at least **12 testers** opted in continuously for
   **14 days** before you can apply for production access. Internal and open testing don't count. Upload the bundle to
   a Closed testing track, invite at least 12 people (friends with Android phones; testers on a paid app get it free
   through the test track), wait 14 days, then apply for production.
6. Promote the release to Production and send it for review.

## Updating the game later

1. Change the game in `../ashbound` as usual (and bump its version).
2. Bump the app's version: `versionCode`/`versionName` in `android/app/build.gradle`, and
   `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` in Xcode. The build number must go up every upload.
3. `npm run sync`, then archive/upload again as above.

## Trailer

`store/trailer/ashbound-trailer.mp4` is a 50-second, 1920x1080 trailer rendered from the real game, with its own
soundtrack. To make it again after an update, run `npm run trailer` (it needs ffmpeg and takes about an hour), or
`PREVIEW=1 npm run trailer` for quick stills to check the shots.

- **Google Play**: upload it to YouTube, then paste the link into *Main store listing → Video*.
- **App Store**: App Previews must be 15 to 30 seconds long and sized for each device class, so cut a shorter
  version from the trailer, for example
  `ffmpeg -ss 13 -t 29 -i store/trailer/ashbound-trailer.mp4 -vf "scale=1920:886:force_original_aspect_ratio=increase,crop=1920:886" -r 30 preview.mp4`.
- It also works on the game's website, social media and press pages.

## Store rules worth knowing

- **Player names**: other players can see the names people type, so the game filters offensive names and lets players
  hide games from a host in the game browser. Chat is fixed phrases only.
- **Multiplayer must work in review**: Apple's reviewer may test online play. Have your own PeerServer running
  and mention in the review notes that a second device is needed to see multiplayer (or that the game browser will be
  empty unless someone is hosting).
- **No external payments or links to buy** in the app (there are none).

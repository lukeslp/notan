# After signing: Play, App Store, downloads, F-Droid

Use the signed artifacts prepared with [RELEASE.md](RELEASE.md). The package
and bundle id is `com.playnotan.app`. Source versions are iOS 1.0.3 (9) and
Android 1.0.3 (8); confirm the version inside each artifact and the current
store state before uploading. Keep operational logs and signing details
outside the repository.

## Google Play

1. Open the existing app, or create a listing if the account has none:
   `Notan: Nonogram`, English (United States), Game, Free.
2. Check the app-signing and upload certificates in Play Console against
   the candidate. Keep the established signing configuration for updates.
3. Upload the signed AAB from
   `android/app/build/outputs/bundle/release/` to Internal testing first.
   Use the release notes in `app-store/google-play/en-US/` and test an
   installed copy before promoting it.
4. Fill the listing from `app-store/google-play/en-US/`, with images from
   `app-store/google-play/images/` and screenshots from
   `app-store/google-play/screenshots/phone/` and `tablet/`.
5. Use `app-store/PRIVACY.md` for data safety, content rating and target
   audience answers. The privacy policy is
   <https://playnotan.com/privacy.html>.

## App Store Connect

1. Open the existing Notan record for `com.playnotan.app` and select the
   intended iOS version. Confirm that the processed build matches it.
2. Fill the listing from `app-store/metadata/en-US/`. Support and marketing
   URL: <https://playnotan.com/>. Privacy policy:
   <https://playnotan.com/privacy.html>.
3. Upload the screenshots from `app-store/screenshots/en-US/` and the
   relevant device folders under `app-store/screenshots/`. Check each
   screenshot against its device slot and the current app layout.
4. Check App Privacy and age-rating answers against
   `app-store/PRIVACY.md`. The native payload collects no data and uses no
   tracking.
5. Test the processed build in TestFlight before attaching it to the
   release and submitting it for review.

## Direct download

The public download page is <https://dr.eamer.dev/downloads/>. The source
repository is public at <https://github.com/lukeslp/notan>.

1. Select the signed release APK under
   `android/app/build/outputs/apk/release/`. Confirm its application id,
   version name, version code and signing certificate against the intended
   release. Do not publish an unsigned or Debug APK.
2. Record the APK's SHA-256 digest and byte size. Use a distinct filename
   for each release, such as `notan-VERSION-CODE-HASH8.apk`, where `HASH8`
   is the first eight characters of the digest.
3. Upload that file to the downloads host under `android/notan/`. Update
   the site's Notan catalog entry with the filename, version, digest, size,
   release date and public source link. Keep the previous artifact available
   until the new download has been verified.
4. Fetch the public APK and compare its digest with the local artifact.
   Confirm that the download page links the intended release and test an
   update over the previous installed version before replacing its link.
   Restore the prior catalog entry if verification fails.

## Hosted F-Droid repository

The hosted binary repository is separate from the official F-Droid catalog.
Use the same signed APK as the direct download so its certificate remains
consistent across distribution channels.

1. Update `metadata/com.playnotan.app.yml` in the distribution repository
   with the actual version and version code, MIT license, public source
   link `https://github.com/lukeslp/notan`, and allowed signing-certificate
   fingerprint. Keep the existing fingerprint for updates.
2. Copy `app-store/google-play/images/icon-512.png` into the distribution
   repository's `metadata/com.playnotan.app/en-US/images/icon.png`.
3. Add the APK with its version, digest and byte size. Rebuild and sign the
   index with that repository's publishing configuration.
4. Stage and validate the index before publishing it. Preserve the prior
   index for rollback, then verify the public index and download the APK
   through an F-Droid client. Check its digest and an installed update.

The app is MIT licensed; see [../LICENSE](../LICENSE). Bundled fonts and
build-time libraries retain their licenses in
[../THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md).

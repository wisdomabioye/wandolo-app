# Roadmap

Constraint: nothing here may need a server of our own.

## Before launch

- [x] Publish `wandolo-content` and the web pages to GitHub Pages.
- [x] Android test build; content updates reach the phone without a new build.
- [x] Release workflow, EAS project, Android signing key and `EXPO_TOKEN`.
- [ ] Review the harder questions (`wandolo-content/REVIEW-questions.md`).
- [ ] Human fact and sensitivity review of all content; mark entries `reviewed`
      with a source, then set `publishDrafts: false` in `wandolo-content`.
- [ ] Privacy and terms (the last step of the plan, needed before public release):
      drafted in `apps/web/src/pages`, governed by the law of England and Wales.
      Review them, set the date, then remove `pending`.
- [ ] Test on a real Android device: map and ordering questions, first launch
      offline, streak reminder, export then import.
- [ ] The same on iOS, after enrolling in the Apple Developer Program.
- [ ] Google Play account; a new personal one needs a 14-day closed test with
      12 testers before going public.
- [ ] Store listings, screenshots, data-safety forms and submission credentials.
- [ ] Check the Android permissions the build asks for (it includes overlay and
      storage ones the app may not need) and block the unused ones.
- [ ] Sentry DSN; for readable stack traces also add the `@sentry/react-native`
      config plugin with an auth token.
- [ ] Argentina has 8 gallery images; the others have 9.
- [ ] Mobile UI smoke test (Maestro).

## Next

- [x] Collections screen.
- [x] Daily guess-the-country puzzle with a shareable result.
- [x] Shareable cards for results and milestones.
- [x] Country comparison.
- [ ] More countries, towards 195. The bundled globe lacks some small states.

## Later

- [ ] Pronunciation audio, music and food.
- [x] Yearly "your geography" recap; "been" and "want to go" map.
- [ ] Localisation.
- [ ] After launch, if players ask for head-to-head play: a code or link that lets a
      friend play the same set and compare scores.
- [ ] Premium through store in-app purchase, if wanted.
- [ ] "Support Wandolo" donations: a tip page opened from Profile on Android, with
      the link kept in the content so it can be switched off.
- [ ] A domain, before many installs depend on the `github.io` addresses, then
      Android `assetlinks.json` / Apple app-site association.

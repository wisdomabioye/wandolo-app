# Roadmap

Constraint: nothing here may need a server of our own.

## Before launch

- [ ] Review the harder questions (`wandolo-content/REVIEW-questions.md`).
- [ ] Human fact and sensitivity review of all content; mark entries `reviewed`
      with a source, then set `publishDrafts: false` in `wandolo-content`.
- [ ] Publish `wandolo-content` and the web pages to GitHub Pages.
- [ ] Test on real iOS and Android devices: map and ordering questions, first
      launch offline, content update, streak reminder, export then import.
- [ ] Real privacy and terms text.
- [ ] Store listings, screenshots and credentials.
- [ ] Sentry DSN; for readable stack traces also add the `@sentry/react-native`
      config plugin with an auth token.
- [ ] Argentina has 8 gallery images; the others have 9.
- [ ] Mobile UI smoke test (Maestro).

## Next

- [ ] Collections screen (the content is already published).
- [ ] Daily guess-the-country puzzle with a shareable result.
- [ ] Shareable cards for results and milestones.
- [ ] Country comparison.
- [ ] A link that lets a friend play the same set and compare scores.
- [ ] More countries, towards 195. The bundled globe lacks some small states.

## Later

- [ ] Pronunciation audio, music and food.
- [ ] Yearly "your geography" recap; "been" and "want to go" map.
- [ ] Localisation.
- [ ] Premium through store in-app purchase, if wanted.
- [ ] A domain, before many installs depend on the `github.io` addresses, then
      Android `assetlinks.json` / Apple app-site association.

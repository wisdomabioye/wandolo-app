# Wandolo

**Know where every country is, recognise its flag, and learn what makes it itself.**

Wandolo is a mobile geography app built around a globe you can spin. It connects
three things usually memorised apart: a country's name, its flag and its place in
the world. It needs no account and has no server of its own: your progress stays
on your phone.

## Contents

- [Why Wandolo](#why-wandolo)
- [Features](#features)
- [Building proficiency](#building-proficiency)
- [Privacy and offline use](#privacy-and-offline-use)
- [Coming next](#coming-next)
- [Development](#development)
- [Releasing](#releasing)

## Why Wandolo

A list of capitals doesn't tell you where anything is. Wandolo shows each country
in its continent, among its neighbours, with its flag beside it, then asks you to
find it again. Recalling it, not just reading it, is what makes it stick.

## Features

**The globe**

- All 195 countries (UN members and observers), coloured by continent.
- Spin, pinch and tap a country to see its flag and where it sits.
- A map of each continent: tap a country or pick it from the list.
- On a country page, see it close up or within its continent.
- Countries you have visited or mastered stand out.

**Compare and collect**

- Put two countries side by side: flags, how far apart they are, and their
  outlines at the same scale, so you see how big they really are.
- Collections, such as island nations, lit up on the globe.

**Your map and your year**

- Mark countries as "Been" or "Want to go" and see them on your own map, with
  how much of the world that covers.
- A yearly look back at your geography: the countries you met, your quizzes and
  puzzles, and the continent and country you played most.

**Cards to share**

- A picture of a quiz result, a day's puzzle (without the answer), a badge, your
  map or your year, sent through any app on your phone.

**Daily puzzle**

- One country a day, the same for everyone: name its flag, then find it on the
  globe, with three tries at each.
- Hints on the way: the continent after a wrong name, then how far and which way
  after a wrong place.
- Share how you did without giving the answer away.

**Flag and map trainer**

- Rounds of ten, from one continent or the whole world: name the flag, find a
  named country, and find the country a flag belongs to.
- Every answer is saved, and the ones you miss come back first.

**Country stories**

- Full pages for 20 countries: location, key facts, culture, etiquette and a
  photo gallery.
- A daily discovery to open something new.
- New stories arrive through content updates, without an app release.

**Challenges**

- Five questions in 60 seconds, at Standard, Hard and Expert level. Each level
  unlocks by scoring 4 out of 5 on the one before.
- Multiple choice, true or false, flag matching, ordering, higher or lower, odd
  one out and tapping the map.
- Answers reviewed afterwards, with explanations.
- A ten-question weekly challenge.

**Practice**

- One topic across countries, such as geography, history, culture or food.
- A review of the questions you missed.

**Progress and journal**

- XP, levels, stars, achievements, learning paths and a daily streak with a
  reminder.
- A journal of saved countries with your own notes, also shown on your map.

## Building proficiency

| Stage | What you do | What it builds |
|---|---|---|
| See | Explore the globe | Which countries are in which continent |
| Learn | Read a country story | Context that makes a place memorable |
| Recall | Train and take challenges | Flags and locations from memory |
| Retain | Review missed questions | Long-term memory |
| Measure | Check topic and country mastery | Knowing what to study next |

A missed challenge question returns after a day, then at longer gaps until you
have got it right three times. A country counts as **mastered** when you know 80%
of its questions.

In the trainer, a country is **learned** when your latest answer was right all
three ways. That covers all 195; challenge questions cover the countries with
stories.

## Privacy and offline use

- No account and no usage tracking. Only crash reports are sent, in builds set up
  for them.
- The app ships with its content, so questions and the globe work from the first
  launch. Photos and flags need a connection the first time.
- Back up or move your progress by exporting and importing a file.

## Coming next

Pronunciation, music and food on country pages, and translations. Challenging a
friend may follow after launch.

## Development

| Path | What it is |
|---|---|
| `apps/mobile` | Expo / React Native app |
| `apps/web` | Landing, privacy, terms and share pages (GitHub Pages) |
| `packages/shared` | Schemas and all game rules (`src/game`) |
| `packages/config`, `packages/tokens` | Brand constants and design tokens |

Content lives in the separate `wandolo-content` repo.

```sh
pnpm install
pnpm --filter @wandolo/mobile prebuild   # after native dependency changes
pnpm --filter @wandolo/mobile ios        # or android
pnpm typecheck && pnpm lint && pnpm test
```

The app ships with a copy of the content, so it works on first launch, even
offline. The release workflow refreshes that copy. To do it by hand, run
`pnpm --filter @wandolo/mobile content:snapshot`; add `--local` to copy from a
built `wandolo-content` checkout next to this repo.

## Releasing

On GitHub: **Actions → Release → Run workflow**, on `main`. It raises the patch
version in `apps/mobile/package.json`, downloads the published content, runs the
checks, commits and tags the result (`v1.0.1`), and starts an EAS production
build. Pull afterwards to get the commit. Pushes never start a build, and content
changes don't need one. For a new series such as `1.1.0`, edit that version.

Release from the workflow: a build started from your machine ships whatever copy
of the content you have. EAS manages the build numbers. Tick **Also send the
build to the store** once `eas submit` has worked by hand for each platform.

Once, before the first release: publish the content, run `eas init` and one
build per platform by hand (this sets up signing), and add an Expo access token
to the repository as the secret `EXPO_TOKEN`. If you later require pull requests
on `main`, let the workflow push its release commit.

The server version of this project ends at commit `55d735c`.

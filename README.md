# Wandolo

Explore countries, take short challenges, keep a journal. No server and no
accounts: content is static files on GitHub Pages, progress lives on the phone.

| Path | What it is |
|---|---|
| `apps/mobile` | Expo / React Native app |
| `apps/web` | Landing, privacy, terms and share pages (GitHub Pages) |
| `packages/shared` | Schemas and all game rules (`src/game`) |
| `packages/config`, `packages/tokens` | Brand constants and design tokens |

Content lives in the separate `wandolo-content` repo.

## Develop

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

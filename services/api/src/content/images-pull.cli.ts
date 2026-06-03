// `pnpm content:images:pull [CODE...|paths|all]` — the MIRROR of content:images.
//
// Downloads the curated images for the given content back from R2 into local
// staging (`content/_images/<key>`). R2 is the durable copy; git only holds the
// attribution (`_credits.json`). Use this to restore the image set on a fresh
// machine, or before re-optimising/re-uploading.
//
//   pnpm content:images:pull NG       (one or more country codes)
//   pnpm content:images:pull paths    (learning-path images only)
//   pnpm content:images:pull all      (or no args → every country + every path)
//
// Logic lives in ./images/run.ts + ./images/r2.ts; this is the process shim
// (excluded from coverage by the `*.cli.ts` glob, like the other content CLIs).

import { runCli } from '../cli.js';
import {
  listCountryYamlFiles,
  loadCountryYaml,
  loadLearningPaths,
  selectCountryFiles,
  STAGING_DIR,
  wantPaths,
} from './contentFiles.js';
import { getObject, requireR2 } from './images/r2.js';
import { downloadCountryImages, downloadPathImages } from './images/run.js';

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const doPaths = wantPaths(args);
  const files = selectCountryFiles(await listCountryYamlFiles(), args);

  if (files.length === 0 && !doPaths) {
    console.log('[content:images:pull] no matching content');
    return; // nothing to do → don't demand R2 credentials
  }

  const r2 = requireR2();
  const downloader = (key: string) => getObject(r2, key);

  let totalDownloaded = 0;
  const allMissing: string[] = [];

  for (const file of files) {
    const country = await loadCountryYaml(file);
    const { downloaded, missingRemote } = await downloadCountryImages({
      country,
      stagingDir: STAGING_DIR,
      downloader,
    });
    totalDownloaded += downloaded.length;
    allMissing.push(...missingRemote);
    console.log(
      `[content:images:pull] ${file}: downloaded ${downloaded.length}, missing-remote ${missingRemote.length}`,
    );
  }

  if (doPaths) {
    for (const row of await loadLearningPaths()) {
      const { downloaded, missingRemote } = await downloadPathImages({
        path: row,
        stagingDir: STAGING_DIR,
        downloader,
      });
      totalDownloaded += downloaded.length;
      allMissing.push(...missingRemote);
      console.log(
        `[content:images:pull] path ${row.slug}: downloaded ${downloaded.length}, missing-remote ${missingRemote.length}`,
      );
    }
  }

  console.log(`[content:images:pull] done — ${totalDownloaded} object(s) → ${STAGING_DIR}`);
  if (allMissing.length > 0) {
    console.log('[content:images:pull] NOT on R2 yet (never uploaded):');
    for (const key of allMissing) console.log(`  - ${key}`);
  }
}

runCli(import.meta.url, 'content:images:pull', main);

// `pnpm content:images [CODE...|paths|all]` — E-09 author tool.
//
// Uploads curated images to R2. Workflow:
//   1. Curate images into `content/_images/<key>`, mirroring the key-based image
//      fields in the content — e.g. `heroImageUrl: countries/ng/hero.jpg` maps to
//      the file `content/_images/countries/ng/hero.jpg`, and a learning path's
//      `coverImageUrl: paths/world-tour/cover.jpg`.
//   2. Set R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET /
//      R2_PUBLIC_URL in `services/api/.env`.
//   3. `pnpm content:images NG`      (one or more country codes)
//      `pnpm content:images paths`   (learning-path images only)
//      `pnpm content:images all`     (or no args → every country + every path)
//
// Logic lives in ./images/run.ts + ./images/r2.ts; this is the process + fs shim
// (excluded from coverage by the `*.cli.ts` glob, like the seed/content CLIs).

import { runCli } from '../cli.js';
import {
  listCountryYamlFiles,
  loadCountryYaml,
  loadLearningPaths,
  selectCountryFiles,
  STAGING_DIR,
  wantPaths,
} from './contentFiles.js';
import { putObject, requireR2 } from './images/r2.js';
import { uploadCountryImages, uploadPathImages } from './images/run.js';

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const doPaths = wantPaths(args);
  const files = selectCountryFiles(await listCountryYamlFiles(), args);

  if (files.length === 0 && !doPaths) {
    console.log('[content:images] no matching content');
    return; // nothing to do → don't demand R2 credentials
  }

  const r2 = requireR2();
  const uploader = (key: string, body: Uint8Array, contentType: string) =>
    putObject(r2, key, body, contentType);

  let totalUploaded = 0;
  const allMissing: string[] = [];

  for (const file of files) {
    const country = await loadCountryYaml(file);
    const { uploaded, missingLocal } = await uploadCountryImages({
      country,
      stagingDir: STAGING_DIR,
      uploader,
    });
    totalUploaded += uploaded.length;
    allMissing.push(...missingLocal);
    console.log(
      `[content:images] ${file}: uploaded ${uploaded.length}, missing-local ${missingLocal.length}`,
    );
  }

  if (doPaths) {
    for (const row of await loadLearningPaths()) {
      const { uploaded, missingLocal } = await uploadPathImages({
        path: row,
        stagingDir: STAGING_DIR,
        uploader,
      });
      totalUploaded += uploaded.length;
      allMissing.push(...missingLocal);
      console.log(
        `[content:images] path ${row.slug}: uploaded ${uploaded.length}, missing-local ${missingLocal.length}`,
      );
    }
  }

  console.log(`[content:images] done — ${totalUploaded} object(s) uploaded → ${r2.publicBase}`);
  if (allMissing.length > 0) {
    console.log('[content:images] MISSING local files (stage them under content/_images/):');
    for (const key of allMissing) console.log(`  - ${key}`);
  }
}

runCli(import.meta.url, 'content:images', main);

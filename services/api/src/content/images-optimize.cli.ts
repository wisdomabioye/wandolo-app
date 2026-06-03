// `pnpm content:images:optimize [CODE...|paths|all]` — E-09 author tool.
//
// Resizes + recompresses the staged images IN PLACE before upload, so R2 (and
// mobile) never serve multi-MB originals (some staged files are 13–22MB, which
// wrecks load times + R2 egress). Operates on exactly the keys the content
// references (same selection as content:images / :pull).
//
//   pnpm content:images:optimize JP MX     (one or more country codes)
//   pnpm content:images:optimize paths     (learning-path images only)
//   pnpm content:images:optimize all       (or no args → every country + path)
//
// Run BEFORE content:images so the upload sends the optimized bytes — and so the
// `?v=` cache-bust hash (computed from local bytes at seed time) reflects them.
// Re-encodes to the SAME format as the extension (content-types stay correct),
// and only overwrites when the result is smaller (never bloats an already-optimal
// file). Each file is re-pullable from R2, so in-place is safe.
//
// Needs `sharp` (devDependency). Logic lives in ./images/run.ts; this is the
// process + sharp shim (excluded from coverage by the `*.cli.ts` glob).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { runCli } from '../cli.js';
import {
  listCountryYamlFiles,
  loadCountryYaml,
  loadLearningPaths,
  selectCountryFiles,
  STAGING_DIR,
  wantPaths,
} from './contentFiles.js';
import { optimizeCountryImages, optimizePathImages, type Optimizer } from './images/run.js';

const MAX_EDGE = 1920; // px — ample for full-bleed mobile (incl. 3x screens)
const QUALITY = 82;

/** The real per-file optimizer: downscale to MAX_EDGE + recompress to the same
 *  format. Returns before/after sizes, or null if the file isn't staged. */
const sharpOptimizer: Optimizer = async (file) => {
  let input: Buffer;
  try {
    input = await fs.readFile(file);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
  const before = input.length;
  const ext = path.extname(file).slice(1).toLowerCase();

  let pipeline = sharp(input, { failOn: 'none' }).rotate(); // bake EXIF orientation
  const meta = await pipeline.metadata();
  if ((meta.width ?? 0) > MAX_EDGE || (meta.height ?? 0) > MAX_EDGE) {
    pipeline = pipeline.resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true });
  }
  if (ext === 'jpg' || ext === 'jpeg') pipeline = pipeline.jpeg({ quality: QUALITY, mozjpeg: true });
  else if (ext === 'png') pipeline = pipeline.png({ compressionLevel: 9 });
  else if (ext === 'webp') pipeline = pipeline.webp({ quality: QUALITY });
  else return { before, after: before }; // svg/gif/unknown — leave alone

  const output = await pipeline.toBuffer();
  if (output.length >= before) return { before, after: before }; // already optimal
  await fs.writeFile(file, output);
  return { before, after: output.length };
};

const mb = (n: number): string => (n / 1_048_576).toFixed(1);

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const doPaths = wantPaths(args);
  const files = selectCountryFiles(await listCountryYamlFiles(), args);

  if (files.length === 0 && !doPaths) {
    console.log('[content:images:optimize] no matching content');
    return;
  }

  let optimized = 0;
  let missing = 0;
  let before = 0;
  let after = 0;

  for (const file of files) {
    const country = await loadCountryYaml(file);
    const r = await optimizeCountryImages({ country, stagingDir: STAGING_DIR, optimizer: sharpOptimizer });
    optimized += r.optimized.length;
    missing += r.missingLocal.length;
    before += r.bytesBefore;
    after += r.bytesAfter;
    console.log(`[content:images:optimize] ${file}: shrunk ${r.optimized.length}, missing-local ${r.missingLocal.length}`);
  }

  if (doPaths) {
    for (const row of await loadLearningPaths()) {
      const r = await optimizePathImages({ path: row, stagingDir: STAGING_DIR, optimizer: sharpOptimizer });
      optimized += r.optimized.length;
      missing += r.missingLocal.length;
      before += r.bytesBefore;
      after += r.bytesAfter;
    }
  }

  const pct = before > 0 ? ` (−${(100 - (after / before) * 100).toFixed(0)}%)` : '';
  console.log(
    `[content:images:optimize] done — ${optimized} shrunk, ${missing} missing-local: ${mb(before)}MB → ${mb(after)}MB${pct}`,
  );
}

runCli(import.meta.url, 'content:images:optimize', main);

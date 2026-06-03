// Resize + recompress staged images IN PLACE before upload, so R2 (and mobile)
// never serve multi-MB originals (some staged files are 13–22MB — that wrecks
// mobile load times and R2 egress). Standalone Node script (kept out of the tsc
// project, like the mobile build-geo.mjs) so it doesn't pull `sharp` into the
// served build / typecheck.
//
//   pnpm --filter @wandolo/api add -D sharp      # one-time
//   pnpm --filter @wandolo/api content:images:optimize          # all staged
//   pnpm --filter @wandolo/api content:images:optimize jp mx    # by country code
//   pnpm --filter @wandolo/api content:images:optimize paths    # learning paths
//
// Run BEFORE `content:images` so the upload sends the optimized bytes — and so
// the `?v=` cache-bust hash (computed from local bytes at seed time) reflects
// them. Re-encodes to the SAME format as the file extension, so content-types
// stay correct. Only overwrites when the result is smaller (never bloats an
// already-optimized file). Each file is re-pullable from R2, so in-place is safe.

import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const STAGING_DIR = path.resolve(process.cwd(), 'content/_images');
const MAX_EDGE = 1920; // px — ample for full-bleed mobile (incl. 3x screens)
const QUALITY = 82;

/** Country codes / `paths` / nothing(all) → directory prefixes under staging. */
function selectedPrefixes(args) {
  const tokens = args.filter((a) => !a.startsWith('-')).map((a) => a.toLowerCase());
  if (tokens.length === 0 || tokens.includes('all')) return ['']; // whole staging dir
  return tokens.map((t) => (t === 'paths' ? 'paths' : `countries/${t}`));
}

/** Recursively list image files under `dir`. */
async function walkImages(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return []; // prefix not staged → skip
    throw err;
  }
  const out = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walkImages(full)));
    else if (/\.(jpe?g|png|webp)$/i.test(e.name)) out.push(full);
  }
  return out;
}

/** Re-encode `file` to the same format, downscaled to MAX_EDGE. Returns the
 *  byte delta, or null if it didn't shrink (left untouched). */
async function optimize(file) {
  const before = (await stat(file)).size;
  const ext = path.extname(file).slice(1).toLowerCase();
  let pipeline = sharp(await readFile(file), { failOn: 'none' }).rotate(); // bake EXIF orientation
  const meta = await pipeline.metadata();
  if ((meta.width ?? 0) > MAX_EDGE || (meta.height ?? 0) > MAX_EDGE) {
    pipeline = pipeline.resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true });
  }
  if (ext === 'jpg' || ext === 'jpeg') pipeline = pipeline.jpeg({ quality: QUALITY, mozjpeg: true });
  else if (ext === 'png') pipeline = pipeline.png({ compressionLevel: 9 });
  else if (ext === 'webp') pipeline = pipeline.webp({ quality: QUALITY });
  else return null;

  const out = await pipeline.toBuffer();
  if (out.length >= before) return null; // already optimal — don't bloat it
  await writeFile(file, out);
  return { before, after: out.length };
}

const mb = (n) => (n / 1_048_576).toFixed(1);

async function main() {
  const prefixes = selectedPrefixes(process.argv.slice(2));
  const files = (await Promise.all(prefixes.map((p) => walkImages(path.join(STAGING_DIR, p))))).flat();
  if (files.length === 0) {
    console.log('[optimize-images] no staged images matched');
    return;
  }
  let shrunk = 0;
  let before = 0;
  let after = 0;
  for (const file of files) {
    const r = await optimize(file);
    if (!r) continue;
    shrunk += 1;
    before += r.before;
    after += r.after;
  }
  console.log(
    `[optimize-images] ${files.length} scanned, ${shrunk} shrunk: ${mb(before)}MB → ${mb(after)}MB` +
      (before > 0 ? ` (−${(100 - (after / before) * 100).toFixed(0)}%)` : ''),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

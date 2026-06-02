// Cache-busting image versions. A replaced image keeps its R2 KEY (e.g.
// `countries/ng/gallery-2.jpg`), so its URL is unchanged — and the mobile image
// cache (expo-image, memory-disk) keys by URL, serving the stale image even
// across an app restart. To defeat that, the seed appends a short content hash
// as `?v=` to each image URL; when an image's bytes change, its hash changes,
// the URL changes, and the client refetches.
//
// The hash is derived from the STAGED file (the same bytes `content:images`
// uploads to R2), keyed by its R2 key = path relative to the staging dir. When
// nothing is staged (e.g. a prod seed without raw images), the map is empty and
// URLs are simply un-versioned — same as before, no breakage.

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

/** Short content hash (first 10 hex of sha256) — enough to be collision-safe
 *  for cache-busting while keeping URLs short. */
function shortHash(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 10);
}

/** Walk the staging tree and map every staged image (keyed by its R2 key = path
 *  relative to `stagingDir`, posix-separated) to a short content hash. `_*`
 *  sidecars (e.g. `_credits.json`) are skipped. A missing dir → empty map, so
 *  cache-busting is simply off when nothing is staged. */
export async function loadImageVersions(stagingDir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};

  async function walk(dir: string): Promise<void> {
    let entries: import('node:fs').Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw err;
    }
    for (const e of entries) {
      if (e.name.startsWith('_')) continue; // sidecars (_credits.json, …)
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        await walk(full);
      } else if (e.isFile()) {
        const key = path.relative(stagingDir, full).split(path.sep).join('/');
        out[key] = shortHash(await fs.readFile(full));
      }
    }
  }

  await walk(stagingDir);
  return out;
}

// E-09 — orchestration: upload R2 images (country + learning-path) from a local
// staging dir.
//
// The author curates images into `<stagingDir>/<key>` mirroring the object keys
// in the content (the key-based image fields ARE the keys, e.g. the field
// `heroImageUrl: countries/ng/hero.jpg` → file `<stagingDir>/countries/ng/hero.jpg`,
// and a path's `coverImageUrl: paths/world-tour/cover.jpg`). `uploader` is
// injected so this is unit-testable without live R2.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { CountryContent } from '@wandolo/shared';
import { collectImageKeys, collectPathImageKeys, contentTypeForKey } from './refs.js';

/** PUTs `body` to `key`. The real impl wraps `putObject`; tests pass a spy. */
export type Uploader = (key: string, body: Uint8Array, contentType: string) => Promise<void>;

export interface UploadResult {
  /** Keys uploaded this run. */
  uploaded: string[];
  /** R2 image keys with no staged local file (author still needs to add them). */
  missingLocal: string[];
}

/** Upload each key's staged file from `<stagingDir>/<key>`. Keys with no local
 *  file are reported as `missingLocal` (the author still needs to stage them). */
export async function uploadKeys(
  keys: readonly string[],
  stagingDir: string,
  uploader: Uploader,
): Promise<UploadResult> {
  const uploaded: string[] = [];
  const missingLocal: string[] = [];
  for (const key of keys) {
    const file = path.join(stagingDir, key);
    let body: Buffer;
    try {
      body = await fs.readFile(file);
    } catch (err) {
      // Only a genuinely absent file is "missing local" (the author still needs
      // to stage it). A staged-but-unreadable file (EACCES) or a directory at
      // the key path (EISDIR) is a real fault — surface it rather than mask it.
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        missingLocal.push(key);
        continue;
      }
      throw err;
    }
    await uploader(key, body, contentTypeForKey(key));
    uploaded.push(key);
  }
  return { uploaded, missingLocal };
}

export async function uploadCountryImages(args: {
  country: CountryContent;
  stagingDir: string;
  uploader: Uploader;
}): Promise<UploadResult> {
  return uploadKeys(collectImageKeys(args.country), args.stagingDir, args.uploader);
}

export async function uploadPathImages(args: {
  path: { coverImageUrl?: string | null };
  stagingDir: string;
  uploader: Uploader;
}): Promise<UploadResult> {
  return uploadKeys(collectPathImageKeys(args.path), args.stagingDir, args.uploader);
}

// ── Sync-down (restore local staging from R2) ───────────────────────────────
// The mirror of upload: pull each key's bytes from R2 back to `<stagingDir>/<key>`
// so the curated images can be restored on a fresh machine (R2 is the durable
// copy; git only holds the attribution).

/** Fetches `key`'s bytes from R2, or null if the object doesn't exist. */
export type Downloader = (key: string) => Promise<Uint8Array | null>;

export interface DownloadResult {
  /** Keys written to local staging this run. */
  downloaded: string[];
  /** Keys with no object on R2 (never uploaded). */
  missingRemote: string[];
}

/** Download each key from R2 into `<stagingDir>/<key>`, creating directories as
 *  needed. Keys absent on R2 are reported as `missingRemote`. */
export async function downloadKeys(
  keys: readonly string[],
  stagingDir: string,
  downloader: Downloader,
): Promise<DownloadResult> {
  const downloaded: string[] = [];
  const missingRemote: string[] = [];
  for (const key of keys) {
    const body = await downloader(key);
    if (body === null) {
      missingRemote.push(key);
      continue;
    }
    const file = path.join(stagingDir, key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, body);
    downloaded.push(key);
  }
  return { downloaded, missingRemote };
}

export async function downloadCountryImages(args: {
  country: CountryContent;
  stagingDir: string;
  downloader: Downloader;
}): Promise<DownloadResult> {
  return downloadKeys(collectImageKeys(args.country), args.stagingDir, args.downloader);
}

export async function downloadPathImages(args: {
  path: { coverImageUrl?: string | null };
  stagingDir: string;
  downloader: Downloader;
}): Promise<DownloadResult> {
  return downloadKeys(collectPathImageKeys(args.path), args.stagingDir, args.downloader);
}

// ── Optimize (resize/recompress staged images in place) ─────────────────────
// Shrink the staged binaries before upload so R2/mobile never serve multi-MB
// originals. `optimizer` does the real work per file (the CLI wires sharp); this
// orchestrates which keys to touch — exactly the keys the content references, so
// it matches the upload/pull selection.

/** Optimizes the staged file in place. Returns its before/after byte sizes, or
 *  null when the file isn't staged. `after === before` means "left untouched"
 *  (already optimal). The real impl wraps sharp; tests pass a spy. */
export type Optimizer = (file: string) => Promise<{ before: number; after: number } | null>;

export interface OptimizeResult {
  /** Keys whose staged file was actually shrunk. */
  optimized: string[];
  /** Keys with no staged file. */
  missingLocal: string[];
  bytesBefore: number;
  bytesAfter: number;
}

export async function optimizeKeys(
  keys: readonly string[],
  stagingDir: string,
  optimizer: Optimizer,
): Promise<OptimizeResult> {
  const optimized: string[] = [];
  const missingLocal: string[] = [];
  let bytesBefore = 0;
  let bytesAfter = 0;
  for (const key of keys) {
    const result = await optimizer(path.join(stagingDir, key));
    if (result === null) {
      missingLocal.push(key);
      continue;
    }
    bytesBefore += result.before;
    bytesAfter += result.after;
    if (result.after < result.before) optimized.push(key);
  }
  return { optimized, missingLocal, bytesBefore, bytesAfter };
}

export async function optimizeCountryImages(args: {
  country: CountryContent;
  stagingDir: string;
  optimizer: Optimizer;
}): Promise<OptimizeResult> {
  return optimizeKeys(collectImageKeys(args.country), args.stagingDir, args.optimizer);
}

export async function optimizePathImages(args: {
  path: { coverImageUrl?: string | null };
  stagingDir: string;
  optimizer: Optimizer;
}): Promise<OptimizeResult> {
  return optimizeKeys(collectPathImageKeys(args.path), args.stagingDir, args.optimizer);
}

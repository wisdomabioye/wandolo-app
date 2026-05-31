// E-09 — orchestration: upload a country's R2 images from a local staging dir.
//
// The author curates images into `<stagingDir>/<key>` mirroring the object keys
// in the country YAML (the key-based image fields ARE the keys, e.g. the field
// `heroImageUrl: countries/ng/hero.jpg` → file `<stagingDir>/countries/ng/hero.jpg`).
// `uploader` is injected so this is unit-testable without live R2.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { CountryContent } from '@wandolo/shared';
import { collectImageKeys, contentTypeForKey } from './refs.js';

/** PUTs `body` to `key`. The real impl wraps `putObject`; tests pass a spy. */
export type Uploader = (key: string, body: Uint8Array, contentType: string) => Promise<void>;

export interface UploadResult {
  /** Keys uploaded this run. */
  uploaded: string[];
  /** R2 image keys with no staged local file (author still needs to add them). */
  missingLocal: string[];
}

export async function uploadCountryImages(args: {
  country: CountryContent;
  stagingDir: string;
  uploader: Uploader;
}): Promise<UploadResult> {
  const uploaded: string[] = [];
  const missingLocal: string[] = [];
  for (const key of collectImageKeys(args.country)) {
    const file = path.join(args.stagingDir, key);
    let body: Buffer;
    try {
      body = await fs.readFile(file);
    } catch {
      missingLocal.push(key);
      continue;
    }
    await args.uploader(key, body, contentTypeForKey(key));
    uploaded.push(key);
  }
  return { uploaded, missingLocal };
}

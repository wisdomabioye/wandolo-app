// `pnpm content:images:grab <CODE> <file> <url>` — manual curation helper.
//
// Pick a better image yourself (search Unsplash or Wikimedia Commons in the
// browser), copy the PAGE url, and run e.g.:
//   pnpm content:images:grab NG gallery-7.jpg https://unsplash.com/photos/abc123
//   pnpm content:images:grab NG gallery-7.jpg https://commons.wikimedia.org/wiki/File:Durbar.jpg
// It downloads the image into content/_images/countries/ng/gallery-7.jpg AND
// auto-writes the photographer credit (no hand-typing attribution) into that
// folder's _credits.json. Then `content:images NG` uploads it and
// `seed:countries` refreshes the credit. A bare image URL also works but has no
// derivable credit. Logic lives in ./images/*; this is the process shim.

import { runCli } from '../cli.js';
import { STAGING_DIR } from './contentFiles.js';
import { writeCreditsPerFolder } from './images/credits.js';
import { buildFetchDeps } from './images/fetchDeps.js';
import { grabImage } from './images/fetchBinaries.js';

async function main(): Promise<void> {
  const [code, file, url] = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  if (!code || !file || !url) {
    throw new Error(
      'usage: content:images:grab <CODE> <file> <url>  ' +
        '(e.g. content:images:grab NG gallery-7.jpg https://unsplash.com/photos/abc123)',
    );
  }
  if (!/\.[a-z0-9]+$/i.test(file)) {
    throw new Error(`<file> must include an extension, e.g. gallery-7.jpg (got "${file}")`);
  }
  const key = `countries/${code.toLowerCase()}/${file}`;

  const result = await grabImage(key, url, buildFetchDeps());
  switch (result.status) {
    case 'fetched':
      await writeCreditsPerFolder(STAGING_DIR, [result.credit!]);
      console.log(`[content:images:grab] ✓ ${key}`);
      console.log(
        `[content:images:grab] credit: ${result.credit!.author || '(none — bare URL)'}` +
          ` [${result.credit!.source}]`,
      );
      console.log('[content:images:grab] next: pnpm content:images ' + code + ' && pnpm seed:countries');
      break;
    case 'no-key':
      throw new Error('UNSPLASH_ACCESS_KEY is required to grab an Unsplash photo. Set it in .env.');
    case 'unsupported':
      throw new Error(
        `Unrecognised URL. Use an Unsplash photo page, a Wikimedia Commons File page, or a direct image URL.`,
      );
    case 'no-result':
      throw new Error(`No image found at ${url} — check the URL.`);
    case 'empty':
      throw new Error(`Downloaded 0 bytes from ${url}.`);
  }
}

runCli(import.meta.url, 'content:images:grab', main);

// Refresh the catalog bundled into the app (used on first launch and offline).
//
//   content:snapshot           download what is published
//   content:snapshot --local   copy the build from a `wandolo-content` checkout
//                              sitting next to this repo
//
// The release workflow runs this before testing and building, and stops there if
// the content can't be downloaded.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CatalogManifestSchema, assembleCatalog, parseCatalog } from '@wandolo/shared';
import { loadEnv } from '../src/config/env';

const app = path.resolve(__dirname, '..');
const target = path.join(app, 'assets/content/catalog.json');

async function published(base: string): Promise<unknown> {
  const getJson = async (file: string): Promise<any> => {
    const res = await fetch(`${base}/${file}`, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`${base}/${file}: HTTP ${res.status}`);
    return res.json();
  };
  // The query string skips the Pages CDN's short-lived cache.
  const manifest = CatalogManifestSchema.parse(await getJson(`manifest.json?t=${Date.now()}`));
  const index = await getJson(manifest.index);
  const docs = await Promise.all(Object.values(manifest.countries).map(getJson));
  return assembleCatalog(manifest, index, docs);
}

async function main() {
  const args = process.argv.slice(2);
  const base = loadEnv().EXPO_PUBLIC_CONTENT_URL.replace(/\/+$/, '');
  const raw = args.includes('--local')
    ? JSON.parse(
        await readFile(path.resolve(app, '../../../wandolo-content/.snapshot/catalog.json'), 'utf8'),
      )
    : await published(base);

  const catalog = parseCatalog(raw, base);
  if (catalog.countries.length === 0 || catalog.questions.length === 0) {
    throw new Error('The catalog has no countries or no questions.');
  }
  await writeFile(target, JSON.stringify(raw));
  console.log(
    `Bundled catalog ${catalog.contentVersion}: ` +
      `${catalog.countries.length} countries, ${catalog.questions.length} questions.`,
  );
}

main().catch((error) => {
  console.error(`Could not refresh the bundled content. ${error.message}`);
  process.exit(1);
});

// Raise the app's patch version and print it. Used by the release workflow;
// `app.config.ts` reads the version from the same file.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../package.json');
const pkg = JSON.parse(readFileSync(file, 'utf8'));
const [major, minor, patch] = pkg.version.split('.').map(Number);
pkg.version = `${major}.${minor}.${patch + 1}`;
writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
console.log(pkg.version);

// `pnpm content:validate` entry. Validates every YAML under
// content/countries/ and exits non-zero on any failure (CI-friendly).
// All testable logic lives in ./validate.ts; this is the process shim.

import path from 'node:path';
import { runCli } from '../cli.js';
import { formatReport, validateContentDir } from './validate.js';

const CONTENT_DIR = path.resolve(process.cwd(), 'content', 'countries');

async function main(): Promise<void> {
  const report = await validateContentDir(CONTENT_DIR);
  console.log(formatReport(report));
  process.exit(report.ok ? 0 : 1);
}

runCli(import.meta.url, 'content:validate', main);

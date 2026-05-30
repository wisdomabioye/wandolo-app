// E-01 — the emitted JSON Schema reflects the Zod authoring contract, and the
// committed _schema.json stays in lock-step (regenerate via `pnpm content:schema`).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCountryJsonSchema, serializeCountryJsonSchema } from './schema.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_FILE = path.resolve(here, '../../content/countries/_schema.json');

interface JsonSchemaDef {
  type?: string;
  properties?: Record<string, unknown>;
  required?: string[];
}

describe('buildCountryJsonSchema', () => {
  it('describes a CountryContent object with the required authoring fields', () => {
    const schema = buildCountryJsonSchema() as {
      definitions: { CountryContent: JsonSchemaDef };
    };
    const def = schema.definitions.CountryContent;
    expect(def.type).toBe('object');
    expect(def.properties).toHaveProperty('code');
    expect(def.properties).toHaveProperty('gallery');
    expect(def.properties).toHaveProperty('culture');
    // strict() → required lists the authored fields
    expect(def.required).toContain('code');
    expect(def.required).toContain('gallery');
    expect(def.required).toContain('facts');
  });
});

describe('_schema.json (committed)', () => {
  it('matches the generated schema (run `pnpm content:schema` if this fails)', () => {
    const committed = JSON.parse(readFileSync(SCHEMA_FILE, 'utf8'));
    expect(committed).toEqual(buildCountryJsonSchema());
  });

  it('serializes with a trailing newline', () => {
    expect(serializeCountryJsonSchema().endsWith('}\n')).toBe(true);
  });
});

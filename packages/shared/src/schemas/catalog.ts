// The published content catalog — the contract between the `wandolo-content`
// repo (which builds it) and the app (which reads it).
//
// Compatibility rules (older installs must keep working):
//   - within `v1`, only ADD fields; a breaking change publishes `v2` alongside;
//   - an entry this app version doesn't understand (a new question type or
//     achievement rule, say) is skipped, never fails the whole catalog.

import { z } from 'zod';
import { CONTINENTS } from '../enums/continent';
import { AchievementSchema } from './entities/achievement';
import { ChallengeQuestionSchema } from './entities/challengeQuestion';
import { CountrySchema } from './entities/country';
import { LearningPathSchema } from './entities/learningPath';

export const CATALOG_SCHEMA_VERSION = 1;

/** `index` and `countries.XX` are relative paths that change when the file does,
 *  so an update only downloads what differs. */
const CatalogFilesSchema = z.object({
  index: z.string().min(1),
  countries: z.record(z.string().min(1)),
});
export type CatalogFiles = z.infer<typeof CatalogFilesSchema>;

export const CatalogManifestSchema = CatalogFilesSchema.extend({
  schemaVersion: z.literal(CATALOG_SCHEMA_VERSION),
  contentVersion: z.string().min(1),
});
export type CatalogManifest = z.infer<typeof CatalogManifestSchema>;

export const ImageCreditSchema = z.object({
  image: z.string(),
  author: z.string(),
  license: z.string(),
  sourceUrl: z.string(),
});
export type ImageCredit = z.infer<typeof ImageCreditSchema>;

/** JSON carries no Date type and the catalog omits DB-era timestamps. */
const EPOCH = new Date(0);
const withCreatedAt = (row: unknown) =>
  typeof row === 'object' && row !== null
    ? { createdAt: EPOCH, updatedAt: EPOCH, ...row }
    : row;

/** Parse each entry on its own and drop the ones that don't validate. */
function lenientArray<T extends z.ZodTypeAny>(item: T) {
  return z.array(z.unknown()).transform((rows): z.output<T>[] =>
    rows.flatMap((row) => {
      const parsed = item.safeParse(withCreatedAt(row));
      return parsed.success ? [parsed.data as z.output<T>] : [];
    }),
  );
}

export const TopicSchema = z.object({ slug: z.string(), title: z.string() });
export type Topic = z.infer<typeof TopicSchema>;

export const CollectionSchema = z.object({
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  countryCodes: z.array(z.string()),
  sortOrder: z.number().int(),
});
export type Collection = z.infer<typeof CollectionSchema>;

/** A weekly theme narrows the question pool; no filter means everything. */
export const ThemeSchema = z.object({
  slug: z.string(),
  title: z.string(),
  topics: z.array(z.string()).optional(),
  types: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
});
export type Theme = z.infer<typeof ThemeSchema>;

/** A country's place on the globe, whether or not it has a story yet. */
export const AtlasEntrySchema = z.object({
  code: z.string(),
  name: z.string(),
  continent: z.enum(CONTINENTS),
  flagUrl: z.string().nullable(),
  // Added after the first content, so it may be missing.
  areaKm2: z.number().positive().optional(),
});
export type AtlasEntry = z.infer<typeof AtlasEntrySchema>;

export const CatalogSchema = z.object({
  schemaVersion: z.literal(CATALOG_SCHEMA_VERSION),
  contentVersion: z.string().min(1),
  countries: lenientArray(CountrySchema),
  questions: lenientArray(ChallengeQuestionSchema),
  achievements: lenientArray(AchievementSchema),
  paths: lenientArray(LearningPathSchema),
  credits: lenientArray(ImageCreditSchema),
  taxonomy: z.object({ topics: z.array(TopicSchema) }),
  collections: lenientArray(CollectionSchema),
  themes: lenientArray(ThemeSchema),
  files: CatalogFilesSchema,
  // Added after the first content, so it may be missing.
  atlas: lenientArray(AtlasEntrySchema).default([]),
});
export type Catalog = z.infer<typeof CatalogSchema>;

const isAbsoluteUrl = (v: string) => /^[a-z][a-z0-9+.-]*:/i.test(v);

/** Parse a raw catalog and resolve its relative image paths against
 *  `baseUrl`, so images can move hosts without an app release. */
export function parseCatalog(raw: unknown, baseUrl: string): Catalog {
  const catalog = CatalogSchema.parse(raw);
  const base = baseUrl.replace(/\/+$/, '');
  const url = (v: string) => (isAbsoluteUrl(v) ? v : `${base}/${v.replace(/^\/+/, '')}`);
  const opt = (v: string | null) => (v ? url(v) : null);

  return {
    ...catalog,
    atlas: catalog.atlas.map((a) => ({ ...a, flagUrl: opt(a.flagUrl) })),
    countries: catalog.countries.map((c) => ({
      ...c,
      flagUrl: opt(c.flagUrl),
      heroImageUrl: opt(c.heroImageUrl),
      mapImageUrl: opt(c.mapImageUrl),
      facts: c.facts?.map((f) => (f.imageUrl ? { ...f, imageUrl: url(f.imageUrl) } : f)) ?? null,
      culture: c.culture && {
        ...c.culture,
        landmarks: c.culture.landmarks.map((l) => ({
          ...l,
          imageUrl: l.imageUrl ? url(l.imageUrl) : '',
        })),
      },
      gallery: c.gallery?.map((g) => ({ ...g, url: url(g.url) })) ?? null,
    })),
    questions: catalog.questions.map((q) => ({
      ...q,
      imageUrl: opt(q.imageUrl),
      // For `flag_match` the options are images too.
      options: q.type === 'flag_match' ? q.options.map(url) : q.options,
    })),
    paths: catalog.paths.map((p) => ({ ...p, coverImageUrl: opt(p.coverImageUrl) })),
    credits: catalog.credits.map((c) => ({ ...c, image: url(c.image) })),
  };
}

type Json = Record<string, unknown>;

/** Join the downloaded documents into the raw catalog `parseCatalog` reads. */
export function assembleCatalog(
  manifest: CatalogManifest,
  index: Json,
  countryDocs: ReadonlyArray<{ country: unknown; questions: unknown[] }>,
): Json {
  const { schemaVersion, contentVersion, index: indexFile, countries } = manifest;
  return {
    ...index,
    schemaVersion,
    contentVersion,
    files: { index: indexFile, countries },
    countries: countryDocs.map((d) => d.country),
    questions: countryDocs.flatMap((d) => d.questions),
  };
}

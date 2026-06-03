// Integration tests for /countries routes. Real DB (wandolo_test), Redis
// cache mocked (cache stays opt-in via REDIS_URL — tests run without it).

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeTestDb,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { countries } from '../../db/schema/countries.js';
import { userProgress } from '../../db/schema/userProgress.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

let app: FastifyInstance;

beforeAll(async () => {
  if (!integrationTestsEnabled) return;

  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  // REDIS_URL deliberately unset — cache helpers no-op so tests assert pure DB path.
  vi.stubEnv('REDIS_URL', '');
  vi.stubEnv('JWT_SECRET', TEST_JWT_SECRET);
  vi.resetModules();

  const Fastify = (await import('fastify')).default;
  const { default: errorHandler } = await import('../../plugins/errorHandler.js');
  const { default: authenticatePlugin } = await import('../../plugins/authenticate.js');
  const { default: countriesRoutes } = await import('./index.js');

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(countriesRoutes);
  await app.ready();

  await initTestDb();
});

afterAll(async () => {
  if (!integrationTestsEnabled) return;
  await app?.close();
  await closeTestDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  if (!integrationTestsEnabled) return;
  await truncateAll();
});

interface ListEnvelope {
  success: boolean;
  data: {
    items: Array<{ id: string; name: string; continent: string; isActive: boolean }>;
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
  };
}

describe.skipIf(!integrationTestsEnabled)('GET /countries', () => {
  it('returns active countries sorted by name with pagination metadata', async () => {
    await createCountry({ name: 'Brazil', continent: 'South America' });
    await createCountry({ name: 'Argentina', continent: 'South America' });
    await createCountry({ name: 'Canada', continent: 'North America' });

    const res = await app.inject({ method: 'GET', url: '/countries' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as ListEnvelope;
    expect(body.success).toBe(true);
    expect(body.data.items.map((c) => c.name)).toEqual(['Argentina', 'Brazil', 'Canada']);
    expect(body.data.total).toBe(3);
    expect(body.data.page).toBe(1);
    expect(body.data.limit).toBe(50);
    expect(body.data.hasMore).toBe(false);
  });

  it('excludes inactive countries', async () => {
    await createCountry({ name: 'Active', continent: 'Africa' });
    await createCountry({ name: 'Inactive', continent: 'Africa', isActive: false });

    const res = await app.inject({ method: 'GET', url: '/countries' });
    const body = res.json() as ListEnvelope;
    expect(body.data.items.map((c) => c.name)).toEqual(['Active']);
    expect(body.data.total).toBe(1);
  });

  it('filters by continent', async () => {
    await createCountry({ name: 'Kenya', continent: 'Africa' });
    await createCountry({ name: 'Japan', continent: 'Asia' });

    const res = await app.inject({ method: 'GET', url: '/countries?continent=Asia' });
    const body = res.json() as ListEnvelope;
    expect(body.data.items.map((c) => c.name)).toEqual(['Japan']);
    expect(body.data.total).toBe(1);
  });

  // OI-16 split: continent names now contain a space ("North America"). The
  // mobile sends the filter via URLSearchParams, which encodes the space as
  // `+`. This guards the full seam: `+` must decode to a space and pass the
  // `z.enum(CONTINENTS)` filter — otherwise the N/S America screens 400/empty.
  it('filters by a multi-word continent sent `+`-encoded (North America)', async () => {
    await createCountry({ name: 'Canada', continent: 'North America' });
    await createCountry({ name: 'Brazil', continent: 'South America' });

    const res = await app.inject({
      method: 'GET',
      url: '/countries?continent=North+America',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as ListEnvelope;
    expect(body.data.items.map((c) => c.name)).toEqual(['Canada']);
    expect(body.data.total).toBe(1);
  });

  // F-12 multi-select: repeated `?continent=` keys return the UNION.
  it('filters by MULTIPLE continents (repeated keys → union)', async () => {
    await createCountry({ name: 'Kenya', continent: 'Africa' });
    await createCountry({ name: 'Japan', continent: 'Asia' });
    await createCountry({ name: 'France', continent: 'Europe' });

    const res = await app.inject({
      method: 'GET',
      url: '/countries?continent=Africa&continent=Asia',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as ListEnvelope;
    expect(body.data.items.map((c) => c.name).sort()).toEqual(['Japan', 'Kenya']);
    expect(body.data.total).toBe(2);
    expect(body.data.items.some((c) => c.name === 'France')).toBe(false);
  });

  it('rejects an invalid continent value (negative)', async () => {
    const res = await app.inject({ method: 'GET', url: '/countries?continent=Atlantis' });
    expect(res.statusCode).toBe(400);
  });

  it('search is case- and accent-insensitive', async () => {
    await createCountry({ name: 'México', continent: 'North America' });
    await createCountry({ name: 'Morocco', continent: 'Africa' });
    await createCountry({ name: 'Italy', continent: 'Europe' });

    const res = await app.inject({ method: 'GET', url: '/countries?search=mexico' });
    const body = res.json() as ListEnvelope;
    expect(body.data.items.map((c) => c.name)).toEqual(['México']);
  });

  it('paginates correctly with hasMore', async () => {
    // Insert 5 explicit-code rows (createCountry exhausts XA..XZ but 5 is fine).
    const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];
    for (let i = 0; i < names.length; i++) {
      await testDb().insert(countries).values({
        code: `Y${String.fromCharCode(65 + i)}`,
        code3: `Y${String.fromCharCode(65 + i)}Y`,
        name: names[i]!,
        continent: 'Europe',
      });
    }

    const page1 = await app.inject({ method: 'GET', url: '/countries?limit=2&page=1' });
    const body1 = (page1.json() as ListEnvelope).data;
    expect(body1.items.map((c) => c.name)).toEqual(['Alpha', 'Bravo']);
    expect(body1.total).toBe(5);
    expect(body1.hasMore).toBe(true);

    const page3 = await app.inject({ method: 'GET', url: '/countries?limit=2&page=3' });
    const body3 = (page3.json() as ListEnvelope).data;
    expect(body3.items.map((c) => c.name)).toEqual(['Echo']);
    expect(body3.hasMore).toBe(false);
  });

  it('rejects invalid continent with VALIDATION_ERROR envelope', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/countries?continent=Atlantis',
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects limit > MAX_LIMIT', async () => {
    const res = await app.inject({ method: 'GET', url: '/countries?limit=999' });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});

interface DetailEnvelope {
  success: boolean;
  data: {
    country: { id: string; code: string; code3: string; name: string };
    userProgress:
      | null
      | {
          userId: string;
          countryId: string;
          completed: boolean;
        };
  };
}

describe.skipIf(!integrationTestsEnabled)('GET /countries/:id', () => {
  it('resolves by UUID, no auth → userProgress is null', async () => {
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });

    const res = await app.inject({ method: 'GET', url: `/countries/${country.id}` });
    expect(res.statusCode).toBe(200);
    const body = res.json() as DetailEnvelope;
    expect(body.data.country.id).toBe(country.id);
    expect(body.data.userProgress).toBeNull();
  });

  it('resolves by ISO alpha-2 code (lowercase input → uppercase match)', async () => {
    const country = await createCountry({
      code: 'BR',
      code3: 'BRA',
      name: 'Brazil',
      continent: 'South America',
    });

    const res = await app.inject({ method: 'GET', url: '/countries/br' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as DetailEnvelope;
    expect(body.data.country.id).toBe(country.id);
  });

  it('resolves by ISO alpha-3 code', async () => {
    const country = await createCountry({
      code: 'BR',
      code3: 'BRA',
      name: 'Brazil',
      continent: 'South America',
    });

    const res = await app.inject({ method: 'GET', url: '/countries/BRA' });
    expect(res.statusCode).toBe(200);
    const body = res.json() as DetailEnvelope;
    expect(body.data.country.id).toBe(country.id);
  });

  it('returns 404 for unknown id', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/countries/00000000-0000-4000-8000-000000000000',
    });
    expect(res.statusCode).toBe(404);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('returns 404 for inactive country', async () => {
    const country = await createCountry({
      name: 'Hidden',
      continent: 'Africa',
      isActive: false,
    });
    const res = await app.inject({ method: 'GET', url: `/countries/${country.id}` });
    expect(res.statusCode).toBe(404);
  });

  it('includes userProgress overlay when authenticated', async () => {
    const { signWandoloToken } = await import('../../auth/wandoloJwt.js');
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const user = await createUser();
    await testDb().insert(userProgress).values({
      userId: user.id,
      countryId: country.id,
      completed: true,
    });

    const token = signWandoloToken({
      id: user.id,
      email: null,
      authProvider: 'anonymous',
    });
    const res = await app.inject({
      method: 'GET',
      url: `/countries/${country.id}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as DetailEnvelope;
    expect(body.data.userProgress).not.toBeNull();
    expect(body.data.userProgress?.userId).toBe(user.id);
    expect(body.data.userProgress?.completed).toBe(true);
  });

  it('authenticated user without progress → userProgress is null', async () => {
    const { signWandoloToken } = await import('../../auth/wandoloJwt.js');
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const user = await createUser();

    const token = signWandoloToken({
      id: user.id,
      email: null,
      authProvider: 'anonymous',
    });
    const res = await app.inject({
      method: 'GET',
      url: `/countries/${country.id}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const body = res.json() as DetailEnvelope;
    expect(body.data.userProgress).toBeNull();
  });
});

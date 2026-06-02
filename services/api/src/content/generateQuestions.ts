// Auto-generate challenge questions from a country's own facts (flag, capital,
// currency, continent) + the other countries as distractors. This guarantees
// every country has these four factual question types and enlarges the pool
// beyond the hand-authored 15. Emitted objects match `NewChallengeQuestionContent`
// so the seed's `upsertChallengeQuestion` handles them (idempotent via the
// stable `gen-*` slugs).
//
// Pure + DETERMINISTIC: a seeded PRNG (keyed by code+type) shuffles options, so
// re-seeding produces byte-identical rows (upsert → "unchanged") and tests are
// stable. Only UNAMBIGUOUS forward questions are generated — e.g. no "which
// country is in Africa?" (many correct answers).

import { TOUCHABLE_CONTINENTS, type Continent } from '@wandolo/shared';

/** The country facts the generator needs. Subset of the DB countries row. */
export interface GenCountry {
  code: string;
  name: string;
  capital: string | null;
  continent: Continent;
  currencies: ReadonlyArray<{ name: string }> | null;
  languages: ReadonlyArray<string> | null;
  flagUrl: string | null;
}

/** Shape consumed by `upsertChallengeQuestion` (a `NewChallengeQuestionContent`). */
export interface GeneratedQuestion {
  countryCode: string;
  slug: string;
  type: 'multiple_choice' | 'flag_match' | 'image_identify';
  difficulty: number;
  question: string;
  /** Prompt image — set only for `image_identify` (the flag→country question). */
  imageUrl?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isActive: true;
}

const MAX_DISTRACTORS = 3;

/** Deterministic PRNG (xmur3 seed → mulberry32). No Math.random, so the same
 *  seed always yields the same sequence. */
function seededRng(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = (h ^ (h >>> 16)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle driven by the seeded RNG. */
function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Build options = correct + up to 3 distinct distractors (≠ correct), shuffled.
 *  Returns null when there isn't a single distractor (an MCQ needs ≥ 2 options). */
function buildChoice(
  correct: string,
  candidates: readonly string[],
  rng: () => number,
): { options: string[]; correctIndex: number } | null {
  const distractors = shuffle(
    [...new Set(candidates)].filter((v) => v !== correct),
    rng,
  ).slice(0, MAX_DISTRACTORS);
  if (distractors.length === 0) return null;
  const options = shuffle([correct, ...distractors], rng);
  return { options, correctIndex: options.indexOf(correct) };
}

/** Generate the factual question set for one country. Skips a question whose
 *  source field is missing or has no available distractor. */
export function generateCountryQuestions(
  country: GenCountry,
  pool: readonly GenCountry[],
): GeneratedQuestion[] {
  const others = pool.filter((c) => c.code !== country.code);
  const out: GeneratedQuestion[] = [];

  // Flag identification — options are flag image URLs (flag_match contract).
  if (country.flagUrl) {
    const choice = buildChoice(
      country.flagUrl,
      others.map((c) => c.flagUrl).filter((u): u is string => Boolean(u)),
      seededRng(`flag:${country.code}`),
    );
    if (choice) {
      out.push({
        countryCode: country.code,
        slug: 'gen-flag',
        type: 'flag_match',
        difficulty: 1,
        question: `Which of these flags belongs to ${country.name}?`,
        options: choice.options,
        correctIndex: choice.correctIndex,
        explanation: `This is the flag of ${country.name}.`,
        isActive: true,
      });
    }
  }

  // Capital.
  if (country.capital) {
    const choice = buildChoice(
      country.capital,
      others.map((c) => c.capital).filter((v): v is string => Boolean(v)),
      seededRng(`capital:${country.code}`),
    );
    if (choice) {
      out.push({
        countryCode: country.code,
        slug: 'gen-capital',
        type: 'multiple_choice',
        difficulty: 1,
        question: `What is the capital of ${country.name}?`,
        options: choice.options,
        correctIndex: choice.correctIndex,
        explanation: `${country.capital} is the capital of ${country.name}.`,
        isActive: true,
      });
    }
  }

  // Currency (primary currency by name).
  const currency = country.currencies?.[0]?.name;
  if (currency) {
    const choice = buildChoice(
      currency,
      others.flatMap((c) => (c.currencies ?? []).map((cu) => cu.name)),
      seededRng(`currency:${country.code}`),
    );
    if (choice) {
      out.push({
        countryCode: country.code,
        slug: 'gen-currency',
        type: 'multiple_choice',
        difficulty: 2,
        question: `What is the official currency of ${country.name}?`,
        options: choice.options,
        correctIndex: choice.correctIndex,
        explanation: `${country.name} uses the ${currency}.`,
        isActive: true,
      });
    }
  }

  // Continent — distractors from the inhabited continents (plausible wrongs).
  const continentChoice = buildChoice(
    country.continent,
    TOUCHABLE_CONTINENTS,
    seededRng(`continent:${country.code}`),
  );
  if (continentChoice) {
    out.push({
      countryCode: country.code,
      slug: 'gen-continent',
      type: 'multiple_choice',
      difficulty: 1,
      question: `On which continent is ${country.name}?`,
      options: continentChoice.options,
      correctIndex: continentChoice.correctIndex,
      explanation: `${country.name} is in ${country.continent}.`,
      isActive: true,
    });
  }

  // Language — distractors are languages of OTHER countries that this country
  // does NOT also speak (avoids a "wrong" answer that's actually correct).
  const language = country.languages?.[0];
  if (language) {
    const own = new Set(country.languages ?? []);
    const choice = buildChoice(
      language,
      others.flatMap((c) => c.languages ?? []).filter((l) => !own.has(l)),
      seededRng(`language:${country.code}`),
    );
    if (choice) {
      out.push({
        countryCode: country.code,
        slug: 'gen-language',
        type: 'multiple_choice',
        difficulty: 2,
        question: `Which of these languages is widely spoken in ${country.name}?`,
        options: choice.options,
        correctIndex: choice.correctIndex,
        explanation: `${language} is widely spoken in ${country.name}.`,
        isActive: true,
      });
    }
  }

  // Reverse questions — the answer is the COUNTRY NAME; distractors are the
  // other countries. Only generated when the prompt maps to exactly one country
  // (capitals are unique; a currency is included only if no other country in the
  // pool uses it). The country name choice is shared by all three.
  const nameChoice = (key: string) =>
    buildChoice(country.name, others.map((c) => c.name), seededRng(`${key}:${country.code}`));

  // Flag → country (image_identify: flag is the prompt image, options are names).
  if (country.flagUrl) {
    const choice = nameChoice('flagid');
    if (choice) {
      out.push({
        countryCode: country.code,
        slug: 'gen-flag-id',
        type: 'image_identify',
        difficulty: 1,
        question: 'Which country does this flag belong to?',
        imageUrl: country.flagUrl,
        options: choice.options,
        correctIndex: choice.correctIndex,
        explanation: `This is the flag of ${country.name}.`,
        isActive: true,
      });
    }
  }

  // Capital → country.
  if (country.capital) {
    const choice = nameChoice('capitalof');
    if (choice) {
      out.push({
        countryCode: country.code,
        slug: 'gen-capital-of',
        type: 'multiple_choice',
        difficulty: 2,
        question: `${country.capital} is the capital of which country?`,
        options: choice.options,
        correctIndex: choice.correctIndex,
        explanation: `${country.capital} is the capital of ${country.name}.`,
        isActive: true,
      });
    }
  }

  // Currency → country — ONLY when this currency is unique to one country in the
  // pool (else e.g. the Euro has many correct answers).
  const currencyName = country.currencies?.[0]?.name;
  if (
    currencyName &&
    pool.filter((c) => (c.currencies ?? []).some((cu) => cu.name === currencyName)).length === 1
  ) {
    const choice = nameChoice('currencyof');
    if (choice) {
      out.push({
        countryCode: country.code,
        slug: 'gen-currency-of',
        type: 'multiple_choice',
        difficulty: 2,
        question: `The ${currencyName} is the official currency of which country?`,
        options: choice.options,
        correctIndex: choice.correctIndex,
        explanation: `The ${currencyName} is the currency of ${country.name}.`,
        isActive: true,
      });
    }
  }

  return out;
}

/** Generate for every country in the pool (each country's distractors are the
 *  rest of the pool). */
export function generateAllQuestions(pool: readonly GenCountry[]): GeneratedQuestion[] {
  return pool.flatMap((c) => generateCountryQuestions(c, pool));
}

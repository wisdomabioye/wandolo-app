// Onboarding-only sample content. NOT seeded into the catalog — purely
// hardcoded fixtures so onboarding screens render without a network call.
// Per D-08 spec.

export const ONBOARDING_SAMPLE_DISCOVERY = {
  countryName: 'Japan',
  label: "Today's discovery",
  previewFact:
    'Vending machines outnumber people 1 to 23 — for everything from hot meals to umbrellas.',
  // Public Wikimedia image; replaced by R2 asset in production.
  heroImageUrl:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Skyscrapers_of_Shinjuku_2009_January.jpg/1280px-Skyscrapers_of_Shinjuku_2009_January.jpg',
} as const;

export const ONBOARDING_SAMPLE_QUESTION = {
  prompt: 'What is the capital of Japan?',
  options: ['Osaka', 'Kyoto', 'Tokyo', 'Sapporo'],
  correctIndex: 2,
} as const;

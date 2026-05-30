// Store-CTA band below features. Per N-04. The iOS Smart App Banner meta tag
// and Android intent fallback land once the App Store ID + release package are
// known (S-06 / P-08); for now this is the badge band with click tracking hook.

import { StoreBadges, type StorePlatform } from '../components/StoreBadges';

export function StoreCta() {
  const handleCta = (platform: StorePlatform): void => {
    // Wire to PostHog `store_cta_clicked` once the web analytics adapter lands
    // (mirrors mobile's `track()` swap point). Intentionally a no-op in V1.
    void platform;
  };

  return (
    <section className="bg-bg">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 py-16 text-center">
        <h2 className="font-serif text-3xl text-ink sm:text-4xl">Start exploring today</h2>
        <p className="max-w-md text-ink2">
          Free to start — explore countries, take challenges, and track your journey.
        </p>
        <div className="flex justify-center">
          <StoreBadges onCta={handleCta} />
        </div>
      </div>
    </section>
  );
}

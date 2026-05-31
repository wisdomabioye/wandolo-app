// App Store + Google Play CTAs (N-02 / N-04). Badge artwork is swapped for the
// official assets once store listings exist (S-06); until then these are text
// buttons pointing at the placeholder-safe URLs in @wandolo/config.
//
// `onCta` lets callers fire PostHog `store_cta_clicked {platform}` (N-04)
// without this presentational component owning analytics.

import { BRAND } from '@wandolo/config';

export type StorePlatform = 'ios' | 'android';

export interface StoreBadgesProps {
  onCta?: (platform: StorePlatform) => void;
}

const STORES: ReadonlyArray<{ platform: StorePlatform; label: string; sub: string; href: string }> = [
  { platform: 'ios', label: 'App Store', sub: 'Download on the', href: BRAND.appStoreUrl },
  { platform: 'android', label: 'Google Play', sub: 'Get it on', href: BRAND.playStoreUrl },
];

export function StoreBadges({ onCta }: StoreBadgesProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      {STORES.map((s) => (
        <a
          key={s.platform}
          href={s.href}
          target="_blank"
          rel="noreferrer"
          onClick={() => onCta?.(s.platform)}
          className="flex min-w-44 items-center gap-3 rounded-xl bg-ink px-5 py-3 text-onBrand transition hover:opacity-90"
        >
          <span className="text-left">
            <span className="block text-xs text-onBrand/80">{s.sub}</span>
            <span className="block text-base font-semibold">{s.label}</span>
          </span>
        </a>
      ))}
    </div>
  );
}

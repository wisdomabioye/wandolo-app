// Share target pages (N-07 / N-08). The dynamic OG-image generation + the
// serverless data fetch (country/challenge/achievement details) are blocked on
// Vercel runtime + a server service token and land with N-07/N-08 proper.
//
// What ships now is the universally-useful FALLBACK: an "Open in Wandolo" deep
// link plus store buttons so a shared URL is never a dead end without the app.

import { useParams } from 'react-router-dom';
import { BRAND, deepLink } from '@wandolo/config';
import { StoreBadges } from '../components/StoreBadges';

export type ShareKind = 'country' | 'challenge' | 'achievement';

const COPY: Record<ShareKind, { title: string; param: 'code' | 'id' }> = {
  country: { title: 'Explore this country on Wandolo', param: 'code' },
  challenge: { title: 'Beat this score on Wandolo', param: 'id' },
  achievement: { title: 'Unlock achievements on Wandolo', param: 'id' },
};

export function ShareFallback({ kind }: { kind: ShareKind }) {
  const params = useParams();
  const { title, param } = COPY[kind];
  const value = params[param] ?? '';
  const target = deepLink(`${kind}/${value}`);

  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center gap-6 px-5 py-20 text-center">
      <h1 className="font-serif text-3xl text-ink sm:text-4xl">{title}</h1>
      <a
        href={target}
        className="rounded-lg bg-brand px-6 py-3 font-semibold text-onBrand transition hover:bg-brandPressed"
      >
        Open in {BRAND.appName}
      </a>
      <p className="text-ink2">Don&apos;t have the app yet?</p>
      <div className="flex justify-center">
        <StoreBadges />
      </div>
    </section>
  );
}

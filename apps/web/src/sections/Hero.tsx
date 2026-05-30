// Above-the-fold hero. Per N-02. Big serif headline + subhead + store CTAs,
// with a persimmon accent gradient behind a stylized globe mark.

import { StoreBadges } from '../components/StoreBadges';
import { CompassIcon } from '../components/icons';

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand opacity-20 blur-3xl"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:py-24 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <h1 className="font-serif text-5xl leading-tight text-ink sm:text-6xl">
            Explore the World
          </h1>
          <p className="max-w-md text-lg text-ink2">
            Discover countries, learn fascinating facts, and challenge yourself — the whole
            world, in your pocket.
          </p>
          <StoreBadges />
        </div>
        <div className="flex justify-center md:justify-end">
          <div className="flex h-64 w-64 items-center justify-center rounded-full bg-brandSurface text-brand">
            <CompassIcon width={120} height={120} strokeWidth={1.2} />
          </div>
        </div>
      </div>
    </section>
  );
}

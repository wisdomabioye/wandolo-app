// Four-pillar features grid. Per N-03. Copy from `01-OVERVIEW.md §5` via the
// shared `PILLARS` content; icons from the inline web icon set.

import { PILLARS } from '../content/pillars';
import { PILLAR_ICON } from '../components/icons';

export function Features() {
  return (
    <section id="features" className="bg-bgAlt">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <h2 className="font-serif text-3xl text-ink sm:text-4xl">Everything to feed your curiosity</h2>
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((pillar) => {
            const Icon = PILLAR_ICON[pillar.icon];
            return (
              <article
                key={pillar.icon}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:border-borderStrong"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brandSurface text-brand">
                  <Icon />
                </span>
                <h3 className="text-xl font-semibold text-ink">{pillar.title}</h3>
                <p className="text-sm text-ink2">{pillar.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

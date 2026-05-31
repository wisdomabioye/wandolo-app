// Site header: wordmark + nav + "Get the App" CTA. Per N-01.

import { Link } from 'react-router-dom';
import { BRAND } from '@wandolo/config';

const NAV_LINKS: ReadonlyArray<{ label: string; to: string }> = [
  { label: 'Features', to: '/#features' },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Terms', to: '/terms' },
];

export function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" className="font-serif text-2xl text-ink">
          {BRAND.appName}
        </Link>
        <nav className="hidden items-center gap-6 sm:flex">
          {NAV_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="text-sm text-ink2 transition hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <a
          href={BRAND.appStoreUrl}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-onBrand transition hover:bg-brandPressed"
        >
          Get the App
        </a>
      </div>
    </header>
  );
}

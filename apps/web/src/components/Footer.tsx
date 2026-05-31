// Site footer: copyright, legal links, socials. Per N-01.

import { Link } from 'react-router-dom';
import { BRAND } from '@wandolo/config';

const SOCIALS: ReadonlyArray<{ label: string; handle: string; href: string }> = [
  { label: 'X', handle: BRAND.social.twitter, href: `https://x.com/${BRAND.social.twitter.replace('@', '')}` },
  {
    label: 'Instagram',
    handle: BRAND.social.instagram,
    href: `https://instagram.com/${BRAND.social.instagram.replace('@', '')}`,
  },
];

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border bg-bgAlt">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink3">
          © {year} {BRAND.appName} · {BRAND.supportEmail}
        </p>
        <nav className="flex flex-wrap items-center gap-4 text-sm">
          <Link to="/privacy" className="text-ink2 transition hover:text-ink">
            Privacy
          </Link>
          <Link to="/terms" className="text-ink2 transition hover:text-ink">
            Terms
          </Link>
          {SOCIALS.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noreferrer"
              className="text-ink2 transition hover:text-ink"
            >
              {s.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

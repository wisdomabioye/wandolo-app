// 404 catch-all.

import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-5 py-24 text-center">
      <h1 className="font-serif text-4xl text-ink">Page not found</h1>
      <p className="text-ink2">The page you&apos;re looking for doesn&apos;t exist.</p>
      <Link
        to="/"
        className="rounded-lg bg-brand px-5 py-2.5 font-semibold text-onBrand transition hover:bg-brandPressed"
      >
        Back home
      </Link>
    </section>
  );
}

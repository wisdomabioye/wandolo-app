// Single layout wrapper: header + main slot + footer. Per N-01.

import type { ReactNode } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

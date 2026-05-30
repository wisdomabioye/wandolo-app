// Landing page composition. Per N-02 + N-03 + N-04.

import { Hero } from '../sections/Hero';
import { Features } from '../sections/Features';
import { StoreCta } from '../sections/StoreCta';

export function Home() {
  return (
    <>
      <Hero />
      <Features />
      <StoreCta />
    </>
  );
}

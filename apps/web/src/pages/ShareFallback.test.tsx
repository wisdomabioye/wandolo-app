import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { deepLink } from '@wandolo/config';
import { ShareFallback } from './ShareFallback';

describe('ShareFallback', () => {
  it('builds an "Open in Wandolo" deep link from the country code', () => {
    render(
      <MemoryRouter initialEntries={['/share/country/NG']}>
        <Routes>
          <Route path="/share/country/:code" element={<ShareFallback kind="country" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Open in/i })).toHaveAttribute(
      'href',
      deepLink('country/NG'),
    );
  });

  it('uses the :id param for challenge shares', () => {
    render(
      <MemoryRouter initialEntries={['/share/challenge/abc123']}>
        <Routes>
          <Route path="/share/challenge/:id" element={<ShareFallback kind="challenge" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Open in/i })).toHaveAttribute(
      'href',
      deepLink('challenge/abc123'),
    );
  });

  it('falls back to an empty segment when the route param is absent', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<ShareFallback kind="country" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Open in/i })).toHaveAttribute(
      'href',
      deepLink('country/'),
    );
  });

  it('builds an achievement deep link', () => {
    render(
      <MemoryRouter initialEntries={['/share/achievement/globe-trotter']}>
        <Routes>
          <Route path="/share/achievement/:id" element={<ShareFallback kind="achievement" />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Open in/i })).toHaveAttribute(
      'href',
      deepLink('achievement/globe-trotter'),
    );
  });
});

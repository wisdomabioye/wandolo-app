import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BRAND } from '@wandolo/config';
import { Header } from './Header';

function renderHeader() {
  return render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>,
  );
}

describe('Header', () => {
  it('renders the wordmark and nav links', () => {
    renderHeader();
    expect(screen.getAllByText(BRAND.appName).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Features' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Terms' })).toBeInTheDocument();
  });

  it('links "Get the App" to the App Store URL', () => {
    renderHeader();
    expect(screen.getByRole('link', { name: /Get the App/i })).toHaveAttribute(
      'href',
      BRAND.appStoreUrl,
    );
  });
});

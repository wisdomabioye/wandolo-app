import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BRAND } from '@wandolo/config';
import { Footer } from './Footer';

describe('Footer', () => {
  it('renders the current-year copyright with support email', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    const year = String(new Date().getFullYear());
    expect(screen.getByText(new RegExp(`${year}.*${BRAND.appName}`))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(BRAND.supportEmail))).toBeInTheDocument();
  });
});

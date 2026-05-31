import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BRAND } from '@wandolo/config';
import { Hero } from './Hero';

describe('Hero', () => {
  it('renders the headline and subhead', () => {
    render(<Hero />);
    expect(screen.getByRole('heading', { name: 'Explore the World' })).toBeInTheDocument();
    expect(screen.getByText(/Discover countries/i)).toBeInTheDocument();
  });

  it('links both store CTAs to the configured URLs', () => {
    render(<Hero />);
    const ios = screen.getByRole('link', { name: /App Store/i });
    const android = screen.getByRole('link', { name: /Google Play/i });
    expect(ios).toHaveAttribute('href', BRAND.appStoreUrl);
    expect(android).toHaveAttribute('href', BRAND.playStoreUrl);
  });
});

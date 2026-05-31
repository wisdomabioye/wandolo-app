import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BRAND } from '@wandolo/config';
import { StoreBadges } from './StoreBadges';

describe('StoreBadges', () => {
  it('renders both stores with correct hrefs', () => {
    render(<StoreBadges />);
    expect(screen.getByRole('link', { name: /App Store/i })).toHaveAttribute('href', BRAND.appStoreUrl);
    expect(screen.getByRole('link', { name: /Google Play/i })).toHaveAttribute(
      'href',
      BRAND.playStoreUrl,
    );
  });

  it('fires onCta with the platform when clicked', () => {
    const onCta = vi.fn();
    render(<StoreBadges onCta={onCta} />);
    screen.getByRole('link', { name: /App Store/i }).click();
    expect(onCta).toHaveBeenCalledWith('ios');
    screen.getByRole('link', { name: /Google Play/i }).click();
    expect(onCta).toHaveBeenCalledWith('android');
  });
});

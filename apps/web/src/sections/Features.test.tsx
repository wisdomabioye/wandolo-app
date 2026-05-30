import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Features } from './Features';
import { PILLARS } from '../content/pillars';

describe('Features', () => {
  it('renders all four pillars with their copy', () => {
    render(<Features />);
    expect(PILLARS).toHaveLength(4);
    for (const pillar of PILLARS) {
      expect(screen.getByRole('heading', { name: pillar.title })).toBeInTheDocument();
      expect(screen.getByText(pillar.description)).toBeInTheDocument();
    }
  });

  it('exposes a #features anchor for in-page nav', () => {
    const { container } = render(<Features />);
    expect(container.querySelector('#features')).not.toBeNull();
  });
});

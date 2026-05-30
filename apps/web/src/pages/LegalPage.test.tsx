import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LegalPage, type LegalSection } from './LegalPage';

const SECTIONS: readonly LegalSection[] = [
  { id: 'one', heading: 'Section One', body: 'Body one.' },
  { id: 'two', heading: 'Section Two', body: 'Body two.' },
];

describe('LegalPage', () => {
  it('renders each section with an anchor id', () => {
    const { container } = render(
      <LegalPage title="Privacy Policy" lastUpdated="Pending" sections={SECTIONS} />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
    expect(container.querySelector('#one')).not.toBeNull();
    expect(container.querySelector('#two')).not.toBeNull();
  });

  it('shows the pending banner when flagged', () => {
    render(<LegalPage title="Terms of Service" lastUpdated="Pending" sections={SECTIONS} pending />);
    expect(screen.getByText(/being prepared/i)).toBeInTheDocument();
  });
});

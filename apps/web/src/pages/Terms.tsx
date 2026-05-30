// /terms (N-06). Placeholder structure pending Q-09 copy.

import { LegalPage, type LegalSection } from './LegalPage';

const SECTIONS: readonly LegalSection[] = [
  {
    id: 'acceptance',
    heading: 'Acceptance of terms',
    body: 'Pending final terms copy (Q-09).',
  },
  {
    id: 'use-of-service',
    heading: 'Use of the service',
    body: 'Pending final terms copy (Q-09).',
  },
  {
    id: 'subscriptions',
    heading: 'Subscriptions',
    body: 'Pending final terms copy (Q-09).',
  },
];

export function Terms() {
  return <LegalPage title="Terms of Service" lastUpdated="Pending" sections={SECTIONS} pending />;
}

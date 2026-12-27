// /privacy (N-06). Placeholder structure pending Q-08 copy.

import { LegalPage, type LegalSection } from './LegalPage';

const SECTIONS: readonly LegalSection[] = [
  {
    id: 'data-collected',
    heading: 'Data we collect',
    body: 'Pending final privacy copy (Q-08).',
  },
  {
    id: 'how-we-use-it',
    heading: 'How we use your data',
    body: 'Pending final privacy copy (Q-08).',
  },
  {
    id: 'your-rights',
    heading: 'Your rights',
    body: 'There are no accounts. Your progress stays on your device; you can export or erase it from your profile at any time. Pending final privacy copy (Q-08).',
  },
];

export function Privacy() {
  return <LegalPage title="Privacy Policy" lastUpdated="Pending" sections={SECTIONS} pending />;
}

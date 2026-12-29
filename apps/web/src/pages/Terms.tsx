// /terms. DRAFT awaiting the owner's review: fill the bracketed blanks, set
// `lastUpdated` and drop `pending` to publish it as final.

import { BRAND } from '@wandolo/config/brand';
import { LegalPage, type LegalSection } from './LegalPage';

const SECTIONS: readonly LegalSection[] = [
  {
    id: 'acceptance',
    heading: 'Acceptance of terms',
    body: `These terms cover the ${BRAND.appName} app and website, published by ${BRAND.publisherName} ("we"). By using them you agree to these terms. If you do not agree, please do not use them. If you got the app from an app store, the store's terms apply too.`,
  },
  {
    id: 'use-of-service',
    heading: 'Using the app',
    body: 'You may use the app for your own personal, non-commercial learning and enjoyment. Do not use it to break the law, and do not try to disrupt it or the services it downloads from. There are no accounts.',
  },
  {
    id: 'content',
    heading: 'Content and accuracy',
    body: 'The facts and questions are for learning and entertainment. We try to get them right, but they can be wrong or out of date. Do not rely on them for travel, legal, safety or other important decisions; check an official source. Maps are simplified, and how they show borders or place names is not a statement about any territorial claim.',
  },
  {
    id: 'ownership',
    heading: 'Ownership and credits',
    body: `The ${BRAND.appName} name, design and original text belong to us. Many photos belong to other people and are used under their own licences; the app's image credits screen names the author and licence of each. Those licences continue to apply to them.`,
  },
  {
    id: 'progress',
    heading: 'Your progress',
    body: 'Your progress is stored only on your device. We cannot recover it if the device is lost, the app is removed or the data is erased. Use export if you want a copy.',
  },
  {
    id: 'liability',
    heading: 'No warranty and limits of liability',
    body: 'The app and website are provided as they are and may change, be interrupted or stop. As far as the law allows, we give no warranties and are not liable for loss arising from using them or being unable to. Nothing here limits rights you have under consumer law that cannot be limited.',
  },
  {
    id: 'changes-and-contact',
    heading: 'Changes, law and contact',
    body: `If these terms change, we will update this page and the date above. They are governed by the law of England and Wales. Questions: ${BRAND.supportEmail}.`,
  },
];

export function Terms() {
  return <LegalPage title="Terms of Service" lastUpdated="Draft" sections={SECTIONS} pending />;
}

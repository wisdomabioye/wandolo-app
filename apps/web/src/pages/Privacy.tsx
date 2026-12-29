// /privacy. DRAFT awaiting the owner's review: fill the bracketed blanks, set
// `lastUpdated` and drop `pending` to publish it as final.
//
// It describes what the code does. Update it when that changes, e.g. analytics,
// accounts, ads, purchases or a new host.

import { BRAND } from '@wandolo/config/brand';
import { LegalPage, type LegalSection } from './LegalPage';

const SECTIONS: readonly LegalSection[] = [
  {
    id: 'summary',
    heading: 'In short',
    body: `${BRAND.appName} has no accounts, no ads and no analytics. We do not run a server, and your progress stays on your device. This policy covers the ${BRAND.appName} app and this website. They are published by ${BRAND.publisherName} ("we").`,
  },
  {
    id: 'on-your-device',
    heading: 'What stays on your device',
    body: 'The app saves your progress (such as answers, scores, streaks, achievements, journal and the countries you mark on your map), recently viewed countries, recent searches, settings and downloaded content. We cannot see any of it.\n\nIf your device backs up app data, for example to Google or Apple, a copy may be included in that backup under their terms.',
  },
  {
    id: 'downloads',
    heading: 'Downloading content',
    body: 'The app downloads questions and images from GitHub Pages, and this website is hosted there too. As with any web request, GitHub receives your IP address and basic details about the request, and handles them under the GitHub Privacy Statement. We do not send your progress with these requests, and we do not receive GitHub\'s logs of them.\n\nThis website loads its fonts from Google Fonts, so Google receives your IP address when you visit it.',
  },
  {
    id: 'crash-reports',
    heading: 'Crash reports',
    body: 'The app may send a report to Sentry, a crash-reporting service, when something goes wrong. A report can include the error, technical details about your device, operating system and app version, and a record of recent app activity leading up to it. We use reports only to find and fix faults. We have not set the app to send your name, email address or other identifying details. Sentry handles reports under its own privacy policy.',
  },
  {
    id: 'permissions',
    heading: 'Notifications and files',
    body: 'If you allow notifications, the app schedules a streak reminder on your device itself. No push server is involved. You can turn notifications off in your device settings.\n\nWhen you export your progress, the app creates a file and you choose where it goes. When you import, the app reads only the file you pick.',
  },
  {
    id: 'your-choices',
    heading: 'Your choices',
    body: 'You can export or erase your progress from your profile in the app. Uninstalling the app removes its data from your device; a device backup may keep a copy until it is replaced or deleted.',
  },
  {
    id: 'children',
    heading: 'Children',
    body: 'The app does not ask anyone for personal information and does not show ads.',
  },
  {
    id: 'changes-and-contact',
    heading: 'Changes and contact',
    body: `If this policy changes, we will update this page and the date above. Questions: ${BRAND.supportEmail}.`,
  },
];

export function Privacy() {
  return <LegalPage title="Privacy Policy" lastUpdated="Draft" sections={SECTIONS} pending />;
}

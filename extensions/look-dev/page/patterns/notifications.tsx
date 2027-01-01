import { NotificationsButton } from '#page/for-pieces.ts';
import { Open, type Part } from '#extensions/look-dev/page/part.tsx';

const LOADS = { id: 'install', title: 'Installing Flags' };
const DOWNLOADS = { id: 'download', title: 'Downloading Glopper 0.2.0', says: '18 of 96 MB', share: 18 / 96 };
const PAST = [
  {
    id: 'reaction',
    title: 'Your reaction could not be updated',
    says: 'There isn’t enough free disk space. Free up some space and try again.',
    isProblem: true,
    at: '2026-07-14T10:42:00',
  },
  { id: 'update', title: 'Flags updated to 1.3.0', isProblem: false, at: '2026-07-14T10:15:00' },
  { id: 'lost', title: 'Connection lost for 12 seconds', isProblem: false, at: '2026-07-13T18:03:00' },
];
const NONE: readonly never[] = [];

export default {
  name: 'Notifications',
  about: 'Lists what Glopper is doing now and did earlier.',
  examples: [
    { name: 'Nothing going on', shows: <NotificationsButton now={NONE} earlier={PAST} /> },
    { name: 'Taking a while', shows: <NotificationsButton now={[LOADS]} earlier={PAST} /> },
    { name: 'With progress', shows: <NotificationsButton now={[DOWNLOADS]} earlier={PAST} /> },
    {
      name: 'Open',
      size: 'half',
      shows: (
        <Open>
          <NotificationsButton now={[DOWNLOADS, LOADS]} earlier={PAST} />
        </Open>
      ),
    },
    {
      name: 'Empty',
      size: 'half',
      shows: (
        <Open>
          <NotificationsButton now={NONE} earlier={NONE} />
        </Open>
      ),
    },
  ],
  rules: [
    'Only for what Glopper does; changes to a record belong in its Activity.',
    'An action appears here once it takes longer than two seconds.',
    'Errors always appear here, even for a quick action.',
    'The list keeps the newest 50 notifications.',
  ],
} satisfies Part;

import { WebLink } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'External links',
    about: 'Opens externally. Hover to see the URL.',
    shown: (
      <p>
        <WebLink href="https://example.com/pier">The pier in winter</WebLink>
      </p>
    ),
  },
] satisfies Topic[];

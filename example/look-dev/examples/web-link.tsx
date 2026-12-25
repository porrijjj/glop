import { WebLink } from '#page/pieces/web-link.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

export default [
  {
    name: 'Links to other websites',
    about: 'Opens beside glop. Point at it to see where it goes.',
    shown: (
      <p>
        <WebLink href="https://example.com/pier">The pier in winter</WebLink>
      </p>
    ),
  },
] satisfies Topic[];

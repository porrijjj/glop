import { Room } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Scroll container',
    about: 'Scrollable content area below the fixed header and tabs.',
    shown: (
      <div className="framed tall">
        <Room>
          {Array.from({ length: 30 }, (_, i) => (
            <p key={i} className="line-in-room">
              Lantern {i + 1}
            </p>
          ))}
        </Room>
      </div>
    ),
  },
] satisfies Topic[];

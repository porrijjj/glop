import { Room } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Room',
    about: 'The place of a view that scrolls, under a title and tabs that stay.',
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

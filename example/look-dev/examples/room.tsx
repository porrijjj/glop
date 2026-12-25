import { Room } from '#page/pieces/room.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

export default [
  {
    name: 'Room',
    about: 'The place of a view that scrolls, under a title and tabs that stay.',
    shown: (
      <div className="flex h-list flex-col rounded-3 border border-line">
        <Room>
          {Array.from({ length: 30 }, (_, i) => (
            <p key={i} className="py-1">
              Lantern {i + 1}
            </p>
          ))}
        </Room>
      </div>
    ),
  },
] satisfies Topic[];

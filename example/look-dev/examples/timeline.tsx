import { DayHeading, Event, EventPlace } from '#page/pieces/timeline.tsx';
import { Comment } from '#page/pieces/comment.tsx';
import { RecordName } from '#page/pieces/record-name.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { FACES } from './face.tsx';
import { signOf, signOfUser } from './record-name.tsx';

const HREF = '#records';
const theo = <RecordName name="Theo" record={{ id: 'Theo', href: HREF, sign: signOfUser('Theo') }} />;
const progress = { name: 'In progress', tone: 'blue' } as const;

export default [
  {
    name: 'Events of one record',
    about:
      'Who wrote something leads, and anything else is one quiet line. The dot has the color of where the record stood then, and says so when you point at it.',
    shown: (
      <div>
        <DayHeading day="2026-03-12" first />
        <Event
          dot={progress}
          facts={[
            { id: 'says', value: 'Moved to In progress', goesOn: true },
            { id: 'who', value: theo },
          ]}
          at="2026-03-12T22:00:00Z"
          note="Sent by Workbench 4"
          info={[
            { id: 'app', name: 'App', value: 'Workbench 4' },
            { id: 'ai', name: 'AI', value: 'Not recorded' },
          ]}
          last
        />
        <DayHeading day="2026-03-11" first={false} />
        <EventPlace dot={{ name: 'To do' }} last={false}>
          <Comment
            who={theo}
            text="The cap silhouette holds up in the wind. The hook still reads thin from the pier."
            line={{ at: '2026-03-11T21:00:00Z', how: 'clock' }}
            replies={[]}
          />
        </EventPlace>
        <Event
          dot={{ name: 'In review', tone: 'blue', hollow: true }}
          facts={[{ id: 'says', value: 'Created', goesOn: true }]}
          at="2026-03-11T17:30:00Z"
          last
        />
      </div>
    ),
  },
  {
    name: 'Events of many records',
    about: 'The record leads, with its picture beside both lines.',
    shown: (
      <div>
        <Event
          dot={progress}
          about={{
            name: 'Harbor lantern',
            record: { id: 'Harbor lantern', href: HREF },
            picture: { widest: 'cover', type: signOf('asset').type },
          }}
          facts={[
            { id: 'says', value: 'Handed in for review', goesOn: true },
            { id: 'who', value: theo },
          ]}
          at="2026-03-12T22:00:00Z"
          last={false}
        />
        <Event
          dot={{ name: 'Working', tone: 'blue' }}
          about={{ name: 'Iris', record: { id: 'Iris', href: HREF }, picture: { widest: 'cover', face: FACES.Iris } }}
          says="Commented on the front of the lantern"
          facts={[]}
          at="2026-03-12T20:15:00Z"
          last
        >
          <p className="mt-1">Keep the iron hook.</p>
        </Event>
      </div>
    ),
  },
] satisfies Topic[];

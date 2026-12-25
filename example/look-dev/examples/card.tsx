import type { ReactNode } from 'react';
import { Card, LostCard, Works } from '#page/pieces/card.tsx';
import { Share, Stages } from '#page/pieces/progress.tsx';
import { RecordName } from '#page/pieces/record-name.tsx';
import { Time } from '#page/pieces/time.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { GROUPS } from './pill.tsx';
import { signOf, signOfUser } from './record-name.tsx';

const HREF = '#records';
const LONG = 'Rebuild the weathered brass harbor lantern mounting bracket and storm chain assembly for the north pier';
const theo = <RecordName name="Theo" record={{ id: 'Theo', href: HREF, sign: signOfUser('Theo') }} />;

const Side = ({ children }: { children: ReactNode }) => <div className="three-across">{children}</div>;

const STAGES = [
  { name: 'Sketch', says: 'Done', tone: 'green' },
  { name: 'Build', says: 'Done', tone: 'green' },
  { name: 'Paint', says: 'Needs changes · 1 of 6 done', tone: 'red' },
] as const;

export default [
  {
    name: 'Task cards',
    about:
      'Shown on boards and in grids. Starts with its type icon and title, then the summary and cover, then status, pills, assignee and dates. Point at the icon to see the type.',
    shown: (
      <Side>
        <Card
          name="Tune gull wingtip silhouette"
          href={HREF}
          sign={signOf('task')}
          foot={{
            status: { name: 'In progress', tone: 'blue' },
            pills: [
              { name: 'Low', group: GROUPS.priority },
              { name: 'pier-tools', group: GROUPS.repo },
            ],
            facts: [
              {
                id: 'assignee',
                name: 'Assignee',
                value: (
                  <RecordName
                    name="Prop maker"
                    record={{ id: 'Prop maker', href: HREF, sign: signOfUser('Prop maker') }}
                  />
                ),
              },
              { id: 'due', name: 'Due', value: <Time key="due" at="2026-03-11" /> },
            ],
          }}
        />
        <Card
          name={LONG}
          href={HREF}
          sign={signOf('task')}
          about="Keep the iron hook under 600 triangles so twenty brackets can sit along the north pier."
          foot={{
            status: { name: 'Done', tone: 'green' },
            pills: [{ name: 'pier-game', group: GROUPS.repo }],
            facts: [],
          }}
        />
      </Side>
    ),
  },
  {
    name: 'Epic cards',
    about: 'The same card with the icon of an epic. A bar shows how much of it is done.',
    shown: (
      <Side>
        <Card
          name="Light the whole pier"
          href={HREF}
          sign={signOf('epic')}
          about="Every lantern from the boat to the market, hung, lit and swinging in the wind."
          progress={<Share value={0.6} name="Progress" wide />}
          foot={{
            status: { name: 'In progress', tone: 'blue' },
            pills: [
              { name: 'High', group: GROUPS.priority },
              { name: 'pier-game', group: GROUPS.repo },
            ],
            facts: [
              { id: 'assignee', name: 'Assignee', value: theo },
              { id: 'due', name: 'Due', value: <Time key="due" at="2026-03-22" /> },
              { id: 'open', name: 'Open work', value: 4 },
            ],
            at: '2026-03-11T21:00:00Z',
          }}
        />
      </Side>
    ),
  },
  {
    name: 'Asset cards',
    about:
      'A thin strip has one piece for each stage in the color of its workflow progress. After the status comes the stage it is about.',
    shown: (
      <Side>
        <Card
          name="Harbor lantern"
          href={HREF}
          sign={signOf('asset')}
          about="Brass and iron pier lantern carried by the player at dusk. Glass sits inside four cage ribs."
          progress={<Stages stages={STAGES} />}
          foot={{
            status: { name: 'Needs changes', tone: 'red' },
            about: 'Paint',
            pills: [
              { name: 'Still prop', group: GROUPS.type },
              { name: 'Metal', group: GROUPS.tags },
            ],
            facts: [{ id: 'comments', name: 'Comments', value: 3 }],
          }}
        />
        <Card
          name="Harbor lantern, narrow"
          href={HREF}
          sign={signOf('asset')}
          fork="Forked from Harbor lantern at Build"
          about="Slimmer glass profile forked at Build for wall brackets along narrow alleys."
        />
      </Side>
    ),
  },
  {
    name: 'User cards',
    about: 'Says what they do, their user type and what they are working on now.',
    shown: (
      <Side>
        <Card
          name="Theo"
          href={HREF}
          sign={signOfUser('Theo')}
          about="Leads the harbor and plays every build."
          middle={
            <Works
              more={2}
              records={[
                {
                  id: 'a',
                  name: 'Align lantern cage with dusk lighting',
                  record: { id: 'a', href: HREF, sign: signOf('task') },
                  status: { name: 'To do' },
                },
                {
                  id: 'b',
                  name: 'Light the whole pier',
                  record: { id: 'b', href: HREF, sign: signOf('epic') },
                  status: { name: 'In progress', tone: 'blue' },
                },
              ]}
            />
          }
          foot={{
            status: { name: 'Working', tone: 'blue' },
            pills: [{ name: 'Person', group: GROUPS.user }],
            facts: [],
          }}
        />
      </Side>
    ),
  },
  {
    name: 'Problems',
    about:
      'A red border and a message flag a record with a problem in its data. One that isn’t here any more keeps its place among the others.',
    shown: (
      <Side>
        <Card
          name="Dock gull"
          href={HREF}
          sign={signOf('asset')}
          about="Gliding gull used around the harbor pier and fish market."
          problem={{ first: 'Could not read reviews.json.', says: 'Could not read reviews.json.' }}
          foot={{ status: { name: 'Invalid', tone: 'red', hollow: true }, facts: [] }}
        />
        <LostCard name="Pier bollard" says="Missing asset" />
      </Side>
    ),
  },
] satisfies Topic[];

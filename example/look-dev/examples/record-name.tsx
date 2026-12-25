import { Marks, RecordName, TypeIcon, type Sign } from '#page/pieces/record-name.tsx';
import { Named, type Topic } from '#example/look-dev/topic.tsx';
import { FACES } from './face.tsx';

const TYPES = {
  epic: { name: 'Epic', icon: 'layers' },
  task: { name: 'Task', icon: 'task' },
  asset: { name: 'Asset', icon: 'shapes' },
  user: { name: 'User', icon: 'person' },
} as const;

export const signOf = (type: keyof typeof TYPES): Sign => ({ type: TYPES[type] });
export const signOfUser = (name: keyof typeof FACES): Sign => ({ type: TYPES.user, face: FACES[name] });

const NAMES: [string, Sign][] = [
  ['Light the whole pier', signOf('epic')],
  ['Align lantern cage with dusk lighting', signOf('task')],
  ['Harbor lantern', signOf('asset')],
  ['Iris', signOfUser('Iris')],
];

export default [
  {
    name: 'Names of records',
    about:
      'Wherever a line names a record, its user picture or type icon stands before the name. Click it to open the record, or point at it for a moment to see its card. A name that is no record here is plain text.',
    shown: (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {NAMES.map(([name, sign]) => (
          <RecordName key={name} name={name} record={{ id: name, href: '#records', sign }} />
        ))}
        <RecordName name="Mara Quill" />
      </div>
    ),
  },
  {
    name: 'The sign of a title',
    about: 'An icon there has as much room as the picture of a user, so all titles start at the same line.',
    shown: (
      <div className="grid gap-2 text-4 font-2">
        {NAMES.map(([name, sign]) => (
          <span key={name} className="flex items-baseline gap-2">
            <TypeIcon {...sign} title />
            {name}
          </span>
        ))}
      </div>
    ),
  },
  {
    name: 'Marks after a name',
    about: 'That a record is a fork, and that its data has a problem. Each says more when you point at it.',
    shown: (
      <Named
        rows={[
          [
            'A fork',
            <span key="fork">
              Harbor lantern, narrow
              <Marks fork="Forked from Harbor lantern at Build" />
            </span>,
          ],
          [
            'A problem',
            <span key="problem">
              Dock gull
              <Marks problem="Could not read reviews.json. (and 2 more)" />
            </span>,
          ],
        ]}
      />
    ),
  },
] satisfies Topic[];

import { Marks, RecordName, type Sign, TypeIcon } from '#page/for-pieces.ts';
import { HERE, Named, type Topic } from '#extensions/look-dev/page/topic.tsx';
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
    name: 'Record links',
    about:
      'Displays a user avatar or type icon before the record name. Click to open, or hover to preview its card. Names without a record render as plain text.',
    shown: (
      <div className="names">
        {NAMES.map(([name, sign]) => (
          <RecordName key={name} name={name} record={{ id: name, href: HERE, sign }} />
        ))}
        <RecordName name="Mara Quill" />
      </div>
    ),
  },
  {
    name: 'Title icon',
    about: 'Type icons match user avatar width so all record titles align.',
    shown: (
      <div className="titles">
        {NAMES.map(([name, sign]) => (
          <span key={name}>
            <TypeIcon {...sign} title />
            {name}
          </span>
        ))}
      </div>
    ),
  },
  {
    name: 'Record badges',
    about: 'Indicates a forked asset or a data problem. Hover for details.',
    shown: (
      <Named
        rows={[
          [
            'Fork',
            <span key="fork">
              Harbor lantern, narrow
              <Marks fork="Forked from Harbor lantern at Build" />
            </span>,
          ],
          [
            'Problem',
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

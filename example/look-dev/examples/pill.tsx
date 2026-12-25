import { Pill } from '#page/pieces/pill.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

export const GROUPS = {
  type: { name: 'Asset type', icon: 'type', color: 'olive' },
  tags: { name: 'Tags', icon: 'tag', color: 'gray' },
  stage: { name: 'Stage', icon: 'stage', color: 'violet' },
  requirement: { name: 'Requirement', icon: 'requirement', color: 'teal' },
  file: { name: 'File type', icon: 'file-type', color: 'pink' },
  repo: { name: 'Repo', icon: 'code', color: 'orchid' },
  priority: { name: 'Priority', icon: 'flag', color: 'indigo' },
  user: { name: 'User type', icon: 'type', color: 'teal' },
} as const;

type Group = keyof typeof GROUPS;

const ROWS: { name: string; pills: [Group, string][]; means: string }[] = [
  {
    name: 'Asset type',
    pills: [
      ['type', 'Still prop'],
      ['type', 'Moving prop'],
    ],
    means: 'Which sort of asset it is.',
  },
  {
    name: 'Tags',
    pills: [
      ['tags', 'Metal'],
      ['tags', 'Handheld'],
    ],
    means: 'What else is true of it, as many as fit.',
  },
  {
    name: 'Stage',
    pills: [
      ['stage', 'Sketch'],
      ['stage', 'Build'],
      ['stage', 'Paint'],
    ],
    means: 'Which stage an asset is at, or which stages a tool or validation covers.',
  },
  {
    name: 'Requirement',
    pills: [
      ['requirement', 'Required'],
      ['requirement', 'Optional'],
    ],
    means: 'Whether a validation is needed to approve a step.',
  },
  {
    name: 'File type',
    pills: [
      ['file', 'Image'],
      ['file', 'Video'],
      ['file', 'Sound'],
    ],
    means: 'What kind of file a record holds.',
  },
  {
    name: 'Repo',
    pills: [
      ['repo', 'pier-game'],
      ['repo', 'pier-tools'],
    ],
    means: 'A new group introduced by a project, showing which repo a task belongs to.',
  },
  {
    name: 'Mixed groups',
    pills: [
      ['type', 'Still prop'],
      ['tags', 'Metal'],
      ['stage', 'Build'],
    ],
    means: 'Pills from different groups sit side by side on a card and stay easy to tell apart.',
  },
];

const Rows = () => (
  <dl className="grid gap-3">
    {ROWS.map(({ name, pills, means }) => (
      <div key={name} className="pill-groups">
        <dt className="font-2">{name}</dt>
        <dd className="flex flex-wrap gap-1">
          {pills.map(([group, pill]) => (
            <Pill key={pill} name={pill} group={GROUPS[group]} />
          ))}
        </dd>
        <dd className="text-soft">{means}</dd>
      </div>
    ))}
  </dl>
);

export default [
  {
    name: 'Pills',
    about:
      'A pill is a short label from a fixed list, and every pill belongs to a group. The group sets the color and the icon on every page, and pointing at a pill shows its group’s name.',
    shown: <Rows />,
  },
] satisfies Topic[];

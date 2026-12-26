import { Pill } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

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
    means: 'The asset type.',
  },
  {
    name: 'Tags',
    pills: [
      ['tags', 'Metal'],
      ['tags', 'Handheld'],
    ],
    means: 'Additional labels applied to the asset.',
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
    means: 'The format of files in a record.',
  },
  {
    name: 'Repo',
    pills: [
      ['repo', 'pier-game'],
      ['repo', 'pier-tools'],
    ],
    means: 'Custom pill group defined by a project, such as which repo a task belongs to.',
  },
  {
    name: 'Mixed groups',
    pills: [
      ['type', 'Still prop'],
      ['tags', 'Metal'],
      ['stage', 'Build'],
    ],
    means: 'Pills from different groups remain visually distinct side by side.',
  },
];

const Rows = () => (
  <dl className="stack">
    {ROWS.map(({ name, pills, means }) => (
      <div key={name} className="pill-groups">
        <dt>{name}</dt>
        <dd>
          {pills.map(([group, pill]) => (
            <Pill key={pill} name={pill} group={GROUPS[group]} />
          ))}
        </dd>
        <dd>{means}</dd>
      </div>
    ))}
  </dl>
);

export default [
  {
    name: 'Pills',
    about:
      'Short label from a fixed list. Each group sets one color and icon across all pages; hover over a pill to see its group.',
    shown: <Rows />,
  },
] satisfies Topic[];

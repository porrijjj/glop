/** The properties records have by themselves, and those that extensions and the project declare for them. */
import { definitions } from '#backend/rules/definitions.ts';
import { OF_ASSETS, OF_TASKS, OF_VALIDATIONS, OF_WORK } from '#backend/rules/own-properties.ts';
import { OWN } from '#backend/rules/pills.ts';
import type { Extension, Tag, TagGroup } from '#backend/rules/shapes.ts';
import { INVALID, statusLike } from '#backend/rules/statuses.ts';
import { byGroup } from '#backend/rules/tags.ts';
import type { Status } from '#backend/rules/tasks.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import type { Choice, Property } from './properties.ts';
import type { Added } from './record-properties.ts';

/** What the shared files of a project declare. */
export interface Declared {
  readonly statuses: readonly Status[];
  readonly properties: readonly Added[];
  readonly tags: readonly Tag[];
  readonly tag_groups: readonly TagGroup[];
  readonly extensions: readonly Extension[];
}

export const NAME: Property = { id: 'name', name: 'Name', kind: 'text' };
export const AT: Property = { id: 'at', name: 'When', kind: 'date-time' };
export const DATES: readonly Property[] = [
  { id: 'at', name: OF_WORK.at, kind: 'date-time' },
  { id: 'created', name: OF_WORK.created, kind: 'date-time' },
];

export const statusOf = (choices: readonly Choice[]): Property => ({
  id: 'status',
  name: OF_WORK.status,
  kind: 'choice',
  choices,
});
const from = (id: string, name: string, more: Partial<Property> = {}): Property => ({
  id,
  name,
  kind: 'choice',
  names: true,
  ...more,
});

const ofTask = (id: keyof typeof OF_TASKS, more?: Partial<Property>) => from(id, OF_TASKS[id], more);

/** One that somebody adds, the way lists know it. A user or a record is a choice there, and what records say are all there are. */
function listed(added: Added): Property {
  const { types: _types, several: _several, others, kind, of, ...one } = added;
  if (kind === 'user') return { ...one, kind: 'choice', names: true, ...(others ? { who: true } : { from: 'user' }) };
  return kind === 'record' ? { ...one, kind: 'choice', names: true, ...(of && { of }) } : { ...one, kind };
}

/** The properties that records of these types can have besides those of Glopper. */
export const addedTo = ({ properties }: Declared, ...types: readonly string[]): readonly Property[] =>
  properties.filter((one) => types.some((type) => one.types.includes(type))).map(listed);

export const ofStatuses = ({ statuses }: Declared): Property =>
  statusOf([
    ...statuses.map(({ id, name, category, hollow }) => statusLike(id, name, category, { ...(hollow && { hollow }) })),
    INVALID,
  ]);

/** What only epics and tasks have. */
export const ofTasks = (declared: Declared): Property[] => [
  ofTask('requested-by', { who: true, none: 'No requester' }),
  ...addedTo(declared, 'epic', 'task'),
  ofTask('branch'),
  { id: 'pull-request', name: OF_TASKS['pull-request'], kind: 'link' },
];

export const ofTeam: readonly Property[] = [
  {
    id: 'user-type',
    name: 'User type',
    kind: 'choice',
    icon: 'type',
    choices: definitions.types.flatMap((type) => type.types ?? []).map(({ id, name }) => ({ id, name })),
  },
  from('manager', 'Manager', { from: 'user' }),
];

export const ofActivity: readonly Property[] = [
  from('kind', 'Event', {
    choices: [
      { id: 'moved', name: 'Status change' },
      { id: 'assigned', name: 'Assignee change' },
      { id: 'updated', name: 'File update' },
      { id: 'plan', name: 'Plan change' },
      { id: 'review', name: 'Review' },
      { id: 'comment', name: 'Comment' },
    ],
  }),
];

/** Two extensions can have an asset type with one name. Those say which extension they are from. */
export function typeOf(
  { id: extension, name: owner, asset_types: types }: Extension,
  { extensions }: Declared,
): Property {
  const named = extensions.flatMap((one) => one.asset_types.map(({ name }) => name.toLowerCase()));
  const isShared = (name: string) => named.filter((other) => other === name.toLowerCase()).length > 1;
  return {
    id: 'asset-type',
    name: OF_ASSETS['asset-type'],
    kind: 'choice',
    icon: 'type',
    choices: types.map(({ id, name, about }) => ({
      id: wholeId(extension, id),
      name: isShared(name) ? `${name} (${owner})` : name,
      about,
    })),
  };
}

export const stageOf = ({ stages, asset_types: types }: Extension): Property => ({
  id: 'stage',
  name: OF_ASSETS.stage,
  kind: 'choice',
  icon: 'stage',
  color: OWN.stage,
  choices: stages.map(({ id, name }) => ({
    id,
    name,
    types: types.filter((type) => type.stages.includes(id)).map((type) => type.id),
  })),
});

/** One that nobody described says only its name. */
const ofGroup = ({ id, name, about, icon }: TagGroup, tags: readonly Tag[]): Property => ({
  id,
  name,
  kind: 'choice',
  ...(about !== '' && about !== name && { about }),
  ...(icon && { icon }),
  choices: tags,
});

/** Each tag group is a property. Every tag without one is in Tags. */
export const ofTags = (groups: readonly TagGroup[], tags: readonly Tag[]): Property[] => {
  const [loose, ...own] = byGroup({ tags, tag_groups: groups }).map((one) => ofGroup(one.group, one.tags));
  return loose ? [{ ...loose, color: OWN.tags }, ...own] : [];
};

export const YES_OR_NO: readonly Property[] = [
  {
    id: 'needed',
    name: OF_VALIDATIONS.needed,
    kind: 'choice',
    icon: 'requirement',
    color: OWN.requirement,
    choices: [
      { id: 'yes', name: 'Required' },
      { id: 'no', name: 'Optional' },
    ],
  },
  {
    id: 'on',
    name: OF_VALIDATIONS.on,
    kind: 'choice',
    icon: 'scope',
    choices: [
      { id: 'whole', name: 'Whole asset' },
      { id: 'part', name: 'Parts' },
    ],
  },
];

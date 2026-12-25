/** The properties records have by themselves, and those that extensions and the project declare for them. */
import { definitions } from '#backend/rules/definitions.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { OWN } from '#backend/rules/pills.ts';
import type { Extension, Tag, TagGroup } from '#backend/rules/shapes.ts';
import { INVALID, statusLike } from '#backend/rules/statuses.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import type { Choice, Property } from './properties.ts';
import type { Added } from './record-properties.ts';

/** What the shared files of a project declare. */
export interface Declared {
  readonly statuses: Formats['tasks']['statuses'];
  readonly properties: readonly Added[];
  readonly tags: readonly Tag[];
  readonly tag_groups: readonly TagGroup[];
  readonly extensions: readonly Extension[];
}

export const NAME: Property = { id: 'name', name: 'Name', kind: 'text' };
export const AT: Property = { id: 'at', name: 'When', kind: 'date-time' };
export const DATES: readonly Property[] = [
  { id: 'at', name: 'Updated', kind: 'date-time' },
  { id: 'created', name: 'Created', kind: 'date-time' },
];

export const statusOf = (choices: readonly Choice[]): Property => ({
  id: 'status',
  name: 'Status',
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

/** The properties that records of these types can have besides those of glop. */
export const addedTo = ({ properties }: Declared, ...types: readonly string[]): readonly Added[] =>
  properties.filter((one) => types.some((type) => one.types.includes(type)));

export const ofStatuses = ({ statuses }: Declared): Property =>
  statusOf([
    ...statuses.map(({ id, name, category, hollow }) => statusLike(id, name, category, { ...(hollow && { hollow }) })),
    INVALID,
  ]);

/** What only epics and tasks have. */
export const ofTasks = (declared: Declared): Property[] => [
  from('assignee', 'Assignee', { from: 'user' }),
  from('requested-by', 'Requested by', { who: true, none: 'No requester' }),
  ...addedTo(declared, 'epic', 'task'),
  from('branch', 'Branch'),
  { id: 'pull-request', name: 'Pull request', kind: 'link' },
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
    name: 'Asset type',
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
  name: 'Stage',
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

const TAGS: TagGroup = { id: 'tags', name: 'Tags', about: '', icon: 'tag' };

/** Each tag group is a property. Every tag without one is in Tags. */
export const ofTags = (groups: readonly TagGroup[], tags: readonly Tag[]): Property[] => {
  const of = (group: TagGroup) => tags.filter((tag) => (tag.group ?? TAGS.id) === group.id);
  return [{ ...ofGroup(TAGS, of(TAGS)), color: OWN.tags }, ...groups.map((group) => ofGroup(group, of(group)))];
};

export const YES_OR_NO: readonly Property[] = [
  {
    id: 'needed',
    name: 'Requirement',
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
    name: 'Runs on',
    kind: 'choice',
    icon: 'scope',
    choices: [
      { id: 'whole', name: 'Whole asset' },
      { id: 'part', name: 'Parts' },
    ],
  },
];

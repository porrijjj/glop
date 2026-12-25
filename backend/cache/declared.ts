/** The properties records have by themselves, and those that areas and the project declare for them. */
import type { Category } from '#backend/rules/category.ts';
import { definitions } from '#backend/rules/definitions.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { OWN } from '#backend/rules/pills.ts';
import type { Area, Tag, TagGroup } from '#backend/rules/shapes.ts';
import type { Choice, Property } from './properties.ts';

/** What the shared files of a project declare. */
export interface Declared {
  readonly statuses: Formats['tasks']['statuses'];
  readonly properties: Formats['properties'];
  readonly tags: readonly Tag[];
  readonly tag_groups: readonly TagGroup[];
  readonly areas: readonly Area[];
}

export const NAME: Property = { id: 'name', name: 'Name', kind: 'text' };
export const AT: Property = { id: 'at', name: 'When', kind: 'date-time' };
export const DATES: readonly Property[] = [
  { id: 'at', name: 'Updated', kind: 'date-time' },
  { id: 'created', name: 'Created', kind: 'date-time' },
];

/** The color and the look of a status come from what it counts as. */
const looks = new Map<string, Pick<Choice, 'tone' | 'hollow'>>(
  definitions.calculated
    .filter((property) => property.how === 'status-category')
    .flatMap((property) => property.choices ?? [])
    .map(({ id, tone, hollow }) => [id, { ...(tone && { tone }), ...(hollow && { hollow }) }]),
);

const status = (id: string, name: string, category: Category, own: Pick<Choice, 'tone' | 'hollow'> = {}): Choice => ({
  id,
  name,
  ...looks.get(category),
  ...own,
  category,
});

const WRONG = { tone: 'red' } as const;
/** While nobody can say where a record stands, because something about it is wrong. */
const INVALID: Choice = { ...status('invalid', 'Invalid', 'in-progress', { ...WRONG, hollow: true }), onlyUsed: true };
/** Where an asset can stand. Its steps have a list of their own. */
export const OF_ASSETS = [
  status('needs changes', 'Needs changes', 'in-progress', WRONG),
  status('in review', 'In review', 'in-progress', { hollow: true }),
  status('in progress', 'In progress', 'in-progress'),
  status('to do', 'To do', 'to-do'),
  status('done', 'Done', 'done'),
  status('canceled', 'Canceled', 'canceled'),
  INVALID,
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

export const ofTasks = ({ statuses, properties }: Declared): Property[] => [
  statusOf([
    ...statuses.map(({ id, name, category, hollow }) => status(id, name, category, { ...(hollow && { hollow }) })),
    INVALID,
  ]),
  from('assignee', 'Assignee', { from: 'user' }),
  from('requested-by', 'Requested by', { who: true, all: 'All requesters', none: 'No requester' }),
  ...properties,
  from('branch', 'Branch'),
  { id: 'pull-request', name: 'Pull request', kind: 'link' },
  ...DATES,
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
    all: 'All activity',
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

export const typeOf = ({ types }: Area): Property => ({
  id: 'asset-type',
  name: 'Asset type',
  kind: 'choice',
  icon: 'type',
  choices: types.map(({ id, name, about }) => ({ id, name, about })),
});

export const stageOf = ({ stages, types }: Area): Property => ({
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

const ofGroup = ({ id, name, icon }: TagGroup, tags: readonly Tag[]): Property => ({
  id,
  name,
  kind: 'choice',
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
    all: 'Required and optional',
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
    all: 'Whole asset and parts',
    choices: [
      { id: 'whole', name: 'Whole asset' },
      { id: 'part', name: 'Parts' },
    ],
  },
];

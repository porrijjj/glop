/** The project that the examples are of. Nobody has it: it is only what the pieces are told of any project. */
import { project, type Setup } from '#page/for-pieces.ts';

const WORK = {
  status: 'status',
  who: 'assignee',
  facts: ['tasks/epic', 'priority', 'place', 'due'],
  strip: 'progress',
  end: 'at',
};

const SETUP = project.gives.parse({
  version: '1',
  name: 'Harbor',
  you: null,
  users: [],
  pages: [],
  opens: { page: '' },
  sections: [
    { id: 'description', name: 'Description' },
    { id: 'properties', name: 'Properties' },
    { id: 'activity', name: 'Activity', log: true },
  ],
  types: [
    { id: 'tasks/epic', name: 'Epic', article: 'an', many: 'epics', icon: 'layers', picture: 'cover', slots: WORK },
    { id: 'tasks/task', name: 'Task', article: 'a', many: 'tasks', icon: 'checkbox', picture: 'cover', slots: WORK },
    {
      id: 'asset',
      name: 'Asset',
      article: 'an',
      many: 'assets',
      icon: 'shapes',
      picture: 'cover',
      slots: {
        subtype: 'asset-type',
        status: 'status',
        beside: 'stage',
        facts: ['asset-type', 'tags'],
        strip: 'progress',
        end: 'at',
      },
    },
    {
      id: 'user',
      name: 'User',
      article: 'a',
      many: 'users',
      icon: 'person',
      picture: 'face',
      slots: { status: 'user-status', facts: ['user-type'] },
    },
    {
      id: 'validation',
      name: 'Validation',
      article: 'a',
      many: 'validations',
      icon: 'check',
      picture: 'cover',
      slots: { facts: ['needed', 'stage'] },
      column: 'Proves',
    },
    {
      id: 'tool',
      name: 'Tool',
      article: 'a',
      many: 'tools',
      icon: 'wrench',
      picture: 'cover',
      slots: { facts: ['stage'] },
      column: 'Use',
    },
    { id: 'event', name: 'Event', article: 'an', many: 'events', icon: 'clock', picture: 'cover', slots: {} },
  ].map((type) =>
    Object.assign(type, { comments: !['user', 'validation', 'tool'].includes(type.id), document: false }),
  ),
  properties: [
    { id: 'name', name: 'Name', kind: 'text', none: 'No name' },
    { id: 'type', name: 'Type', kind: 'choice', names: true, none: 'No type' },
    {
      id: 'status',
      name: 'Status',
      kind: 'choice',
      none: 'No status',
      choices: [
        { id: 'to-do', name: 'To do', tone: 'plain', category: 'to-do' },
        { id: 'in-progress', name: 'In progress', tone: 'blue', category: 'in-progress' },
        { id: 'in-review', name: 'In review', tone: 'blue', hollow: true, category: 'in-progress' },
        { id: 'needs-changes', name: 'Needs changes', tone: 'red', category: 'in-progress' },
        { id: 'done', name: 'Done', tone: 'green', category: 'done' },
        { id: 'invalid', name: 'Invalid', tone: 'red', hollow: true, category: 'in-progress' },
      ],
    },
    {
      id: 'user-status',
      name: 'Status',
      kind: 'choice',
      none: 'No status',
      choices: [{ id: 'working', name: 'Working', tone: 'blue' }],
    },
    { id: 'tasks/epic', name: 'Epic', kind: 'choice', icon: 'layers', names: true, none: 'No epic' },
    { id: 'assignee', name: 'Assignee', kind: 'choice', icon: 'person', names: true, none: 'No assignee' },
    {
      id: 'priority',
      name: 'Priority',
      kind: 'choice',
      icon: 'flag',
      color: 'indigo',
      none: 'No priority',
      choices: [
        { id: 'high', name: 'High' },
        { id: 'low', name: 'Low' },
      ],
    },
    {
      id: 'place',
      name: 'Location',
      kind: 'choice',
      icon: 'pin',
      color: 'cyan',
      none: 'No location',
      choices: [
        { id: 'pier', name: 'Pier' },
        { id: 'market', name: 'Market' },
        { id: 'shore', name: 'Shore' },
      ],
    },
    { id: 'due', name: 'Due', kind: 'date', none: 'No due' },
    {
      id: 'user-type',
      name: 'User type',
      kind: 'choice',
      icon: 'type',
      color: 'teal',
      none: 'No user type',
      choices: [
        { id: 'person', name: 'Person' },
        { id: 'agent', name: 'Agent' },
      ],
    },
    {
      id: 'stage',
      name: 'Stage',
      kind: 'choice',
      icon: 'stage',
      color: 'violet',
      none: 'No stage',
      choices: [
        { id: 'sketch', name: 'Sketch' },
        { id: 'build', name: 'Build' },
        { id: 'paint', name: 'Paint' },
      ],
    },
    {
      id: 'asset-type',
      name: 'Asset type',
      kind: 'choice',
      icon: 'type',
      color: 'olive',
      none: 'No asset type',
      choices: [
        { id: 'still', name: 'Still prop' },
        { id: 'moving', name: 'Moving prop' },
      ],
    },
    {
      id: 'tags',
      name: 'Tags',
      kind: 'choice',
      icon: 'tag',
      color: 'gray',
      none: 'No tags',
      choices: [
        { id: 'metal', name: 'Metal' },
        { id: 'handheld', name: 'Handheld' },
      ],
    },
    {
      id: 'needed',
      name: 'Requirement',
      kind: 'choice',
      icon: 'requirement',
      color: 'teal',
      none: 'No requirement',
      choices: [
        { id: 'yes', name: 'Required' },
        { id: 'no', name: 'Optional' },
      ],
    },
    { id: 'agent-harness', name: 'Agent harness', kind: 'choice', names: true, none: 'No agent harness' },
    { id: 'agent-model', name: 'Agent model', kind: 'choice', names: true, none: 'No agent model' },
    { id: 'progress', name: 'Progress', kind: 'share', none: 'No progress' },
    { id: 'comments', name: 'Comments', kind: 'number', none: 'No comments' },
    { id: 'at', name: 'Updated', kind: 'date-time', none: 'No updated' },
    { id: 'when', name: 'When', kind: 'date-time', none: 'No when' },
  ],
  workflowProgress: [
    { id: 'needs changes', name: 'Needs changes', tone: 'red' },
    { id: 'in review', name: 'In review', tone: 'blue', weak: true },
    { id: 'in progress', name: 'In progress', tone: 'blue' },
    { id: 'to do', name: 'To do', tone: 'plain' },
    { id: 'waiting', name: 'Waiting', tone: 'plain', weak: true },
    { id: 'done', name: 'Done', tone: 'green' },
  ],
  views: [
    { id: 'list', name: 'List', icon: 'list', lines: 'groups', opens: 'beside' },
    { id: 'grid', name: 'Grid', icon: 'grid', lines: 'groups', opens: 'over' },
    { id: 'table', name: 'Table', icon: 'table', lines: 'groups', opens: 'over' },
    { id: 'board', name: 'Board', icon: 'board', lines: 'columns', opens: 'over' },
    { id: 'timeline', name: 'Timeline', icon: 'clock', lines: 'days', opens: 'over' },
    // Nothing draws this one, so it can only fail
    { id: 'map', name: 'Map', icon: 'pin', lines: 'groups', opens: 'over' },
  ],
  recordTabs: [],
  icons: {},
  fileTypes: [],
  notices: [],
  shut: [],
  extensions: [],
});

/** What files can be is the only thing it has from the open project, so each type looks as it does there. */
export const setupWith = (fileTypes: Setup['fileTypes']): Setup => ({ ...SETUP, fileTypes });

/** Nothing here is by somebody in it. */
export const NOBODY = project.gives.shape.users.element.parse({
  id: 'nobody',
  name: 'Nobody',
  userType: 'person',
  face: { letters: 'NO', color: 'violet', shape: 'circle', userType: 'Person' },
});

export const view = (id: string): Setup['views'][number] => {
  const found = SETUP.views.find((one) => one.id === id);
  if (!found) throw new Error(`There is no view ${id}`);
  return found;
};
export const TYPES = SETUP.types;
export const WORKFLOW = SETUP.workflowProgress;
export const propertyOf = (id: string) => SETUP.properties.find((one) => one.id === id);
/** How a status is called and looks. */
export const statusOf = (status: string) => {
  const {
    name = '',
    tone = 'plain',
    hollow = false,
  } = propertyOf('status')?.choices?.find(({ id }) => String(id) === status) ?? {};
  return { name, tone, hollow };
};

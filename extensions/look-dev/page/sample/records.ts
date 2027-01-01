/** The records in the examples: some work on a harbor, and whoever does it. */
import { row, type Row } from '#page/for-pieces.ts';
import { FILES } from './files.ts';

const { boat, boatBuilt, gull, lantern, outline } = FILES;

const user = (
  id: string,
  name: string,
  userType: 'Person' | 'Agent',
  letters: string,
  color: string,
  more: object,
) => ({
  id,
  type: 'user',
  name,
  face: { letters, color, shape: userType === 'Person' ? 'circle' : 'square', userType },
  status: 'working',
  properties: { 'user-type': [userType.toLowerCase()] },
  ...more,
});

const stagesOf = (...far: readonly string[]) =>
  ['sketch', 'build', 'paint'].map((id, i) => ({
    id,
    workflowProgress: far[i] ?? 'waiting',
    planned: 1,
    finished: far[i] === 'done' ? 1 : 0,
  }));

const LONG_NAME =
  'Rebuild the weathered brass harbor lantern mounting bracket and storm chain assembly for the north pier';

export const ROWS = row.array().parse([
  {
    id: 'pier',
    type: 'tasks/epic',
    name: 'Light the whole pier',
    status: 'in-progress',
    about: 'Every lantern from the boat to the market, hung, lit and swinging in the wind.',
    properties: {
      assignee: ['theo'],
      priority: ['high'],
      due: '2026-03-22',
      progress: 0.6,
      at: '2026-03-11T21:00:00Z',
    },
  },
  {
    id: 'hook',
    type: 'tasks/task',
    name: 'Thicken the lantern hook',
    status: 'in-progress',
    about: 'Keep it under 600 triangles, so twenty of them can hang along the pier.',
    properties: {
      'tasks/epic': ['pier'],
      assignee: ['maker'],
      priority: ['high'],
      place: ['pier'],
      due: '2026-03-15',
      comments: 2,
      at: '2026-03-12T16:00:00Z',
    },
  },
  {
    id: 'cage',
    type: 'tasks/task',
    name: 'Align lantern cage with dusk lighting',
    status: 'to-do',
    about: 'The low sun should fall through the ribs and light the glass, not only the cage.',
    properties: { 'tasks/epic': ['pier'], assignee: ['theo'], place: ['pier'], at: '2026-03-10T09:30:00Z' },
  },
  {
    id: 'barrels',
    type: 'tasks/task',
    name: 'Place barrels by the market',
    status: 'to-do',
    about: 'Group them in stacks of two and three, with some resting on their sides.',
    properties: { place: ['market'], priority: ['low'], at: '2026-03-08T22:50:00Z' },
  },
  {
    id: 'gulls',
    type: 'tasks/task',
    name: 'Tune gull wingtip silhouette',
    status: 'done',
    properties: { assignee: ['maker'], place: ['shore'], at: '2026-03-06T17:20:00Z' },
  },
  {
    id: 'lantern',
    type: 'asset',
    name: 'Harbor lantern',
    status: 'needs-changes',
    about: 'Brass and iron pier lantern carried by the player at dusk. Glass sits inside four cage ribs.',
    cover: lantern,
    stages: stagesOf('done', 'done', 'needs changes'),
    properties: {
      stage: ['paint'],
      'asset-type': ['still'],
      tags: ['metal', 'handheld'],
      at: '2026-03-12T20:00:00Z',
    },
  },
  {
    id: 'narrow',
    type: 'asset',
    name: 'Harbor lantern, narrow',
    status: 'in-review',
    about: 'Slimmer glass for wall brackets along narrow alleys.',
    cover: outline,
    stages: stagesOf('done', 'in review'),
    properties: {
      stage: ['build'],
      'asset-type': ['still'],
      tags: ['metal'],
      uses: ['lantern'],
      at: '2026-03-11T18:40:00Z',
    },
  },
  {
    id: 'boat',
    type: 'asset',
    name: 'Fishing boat',
    status: 'in-progress',
    about: 'The boat that brings the player to the harbor.',
    cover: boat,
    stages: stagesOf('done', 'in progress'),
    properties: { stage: ['build'], 'asset-type': ['still'], at: '2026-03-12T14:30:00Z' },
  },
  {
    id: 'toy',
    type: 'asset',
    name: 'Toy boat',
    status: 'done',
    about: 'A small copy of the fishing boat for the window of the market.',
    cover: boatBuilt,
    stages: stagesOf('done', 'done', 'done'),
    properties: { stage: ['paint'], 'asset-type': ['still'], at: '2026-03-11T15:00:00Z' },
  },
  {
    id: 'rope',
    type: 'asset',
    name: 'Mooring rope',
    status: 'to-do',
    about: 'Holds the boat. Nobody has drawn it yet.',
    stages: stagesOf('to do'),
    properties: { stage: ['sketch'], 'asset-type': ['still'], at: '2026-03-05T10:00:00Z' },
  },
  {
    id: 'bracket',
    type: 'tasks/task',
    name: LONG_NAME,
    status: 'in-review',
    about:
      'The old bracket bends when the wind turns, and the chain hides the hook from the market side. Make both of forged iron, keep the rivets, and check that the lantern still swings freely when a boat bumps into the pier.',
    properties: {
      'tasks/epic': ['pier'],
      assignee: ['iris'],
      priority: ['high'],
      place: ['pier'],
      at: '2026-03-11T08:00:00Z',
    },
  },
  {
    id: 'gull',
    type: 'asset',
    name: 'Dock gull',
    status: 'invalid',
    about: 'Gliding gull used around the harbor pier and fish market.',
    cover: gull,
    problems: { first: 'Could not read reviews.json.', count: 2 },
    properties: { 'asset-type': ['moving'], at: '2026-03-04T11:00:00Z' },
  },
  user('iris', 'Iris', 'Person', 'IR', 'violet', { about: 'Draws the sketches and reviews every build.' }),
  user('theo', 'Theo', 'Person', 'TH', 'orchid', {
    about: 'Leads the harbor and plays every build.',
    works: { records: ['cage', 'pier'], more: 2 },
  }),
  user('maker', 'Prop maker', 'Agent', 'PM', 'olive', {
    about: 'Models and paints what stands on the pier.',
    works: { records: ['hook'], more: 0 },
  }),
  {
    id: 'outline',
    type: 'validation',
    name: 'Outline',
    about: 'The shape matches its drawing from every side.',
    properties: { needed: ['yes'], stage: ['build'] },
  },
  {
    id: 'turntable',
    type: 'tool',
    name: 'Turntable',
    about: 'Films a model while it turns once.',
    cover: FILES.turn,
    properties: { stage: ['build', 'paint'] },
  },
]);

export const names = Object.fromEntries(
  ROWS.map(({ id, name, type, face, status }) => [
    id,
    { name, ...(type && { type }), ...(face && { face }), ...(status && { status }) },
  ]),
);

export function recordOf(id: string): Row {
  const found = ROWS.find((one) => String(one.id) === id);
  if (!found) throw new Error(`There is no record ${id}`);
  return found;
}
export const isKnown = (id: string) => id in names;

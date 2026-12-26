/** The stages of the made-up lantern: one of several files, one with parts and everything a review can find, and two ahead. */
import { MARK } from './comments.ts';
import { pictureAt } from './picture.ts';
import type { Output } from './server.ts';

type Asset = NonNullable<Output<'show'>['asset']>;
type Step = Asset['steps'][number];

const IRIS = { user: 'iris', info: {} };
const THEO = { user: 'theo', info: {} };
const at = '2026-03-10T18:00:00.000Z';

const step = (id: string, stage: string, more: Partial<Step> = {}): Step => ({
  id,
  stage,
  workflow: 'waiting',
  before: [],
  waiting: [],
  open: false,
  needs: [],
  inherited: false,
  live: [],
  files: [],
  attachments: [],
  tools: [],
  validations: [],
  earlier: [],
  outdated: false,
  ...more,
});
const file = (name: string, workflow?: string) => {
  return { ...pictureAt(`lantern/${name}`), ...(workflow !== undefined && { workflow }) };
};

type Validation = Step['validations'][number];
type Outcome = NonNullable<Validation['outcome']>;
const validation = (
  id: string,
  name: string,
  proves: string,
  outcome?: Outcome,
  ...findings: string[]
): Validation => ({
  id,
  name,
  proves,
  required: true,
  evidence: false,
  ...(outcome !== undefined && { outcome }),
  results: findings.map((finding, i) => ({
    validation: id,
    name,
    outcome: outcome ?? 'open',
    finding,
    where: ['Front', 'Side'][i] ?? 'Top',
    evidence: i === 0 ? [file(`${id}.png`)] : [],
  })),
});

const OUTLINE = 'It has the outline of the drawing from every side.';
const steps: Step[] = [
  step('reference', 'reference', {
    workflow: 'done',
    files: [file('pier-at-dusk.png', 'done'), file('old-lamp.png', 'done'), file('handle.png', 'in review')],
    review: { verdict: 'approved', finding: 'Clear from every side.', who: IRIS, userType: 'person', at, evidence: [] },
    outcome: 'pass',
  }),
  step('shape', 'shape', {
    workflow: 'in review',
    open: true,
    note: 'The hook is **thicker** than in the drawing, so a gloved hand can hold it.',
    live: [file('lantern-working.png')],
    files: [file('lantern.png', 'in review')],
    revision: MARK,
    maker: { user: 'modeler', info: { 'agent-harness': 'Workbench' } },
    validations: [
      validation('outline', 'Outline', OUTLINE, 'fail', 'A quarter wider than the drawing.', 'The hook leans back.'),
      validation('grip', 'Grip', 'A gloved hand fits.', 'pass', 'Two fingers of room on each side.'),
      validation('budget', 'Mesh budget', 'It stays under 4,000 triangles.'),
    ],
  }),
  step('shape/glass', 'shape', {
    part: 'glass',
    workflow: 'needs changes',
    files: [file('glass.png', 'needs changes')],
    validations: [validation('outline', 'Outline', OUTLINE, 'pass', 'Matches.')],
    review: {
      verdict: 'needs changes',
      finding: 'It clips into the middle ring.',
      who: THEO,
      userType: 'person',
      at,
      evidence: [],
    },
    outcome: 'fail',
  }),
  step('shape/ring', 'shape', { part: 'ring', waiting: ['shape/glass'], empty: 'waiting' }),
  step('refinement', 'refinement', { waiting: ['shape'], empty: 'waiting' }),
];

const stage = (id: string, workflow: string, started: boolean) => {
  return { id, planned: 1, finished: Number(workflow === 'done'), workflow, started, reviewable: started };
};
export const lantern: Asset = {
  opens: 'shape',
  stages: [
    { ...stage('reference', 'done', true), several: true },
    { ...stage('shape', 'in review', true), unchosen: [{ group: 'location', tags: ['pier', 'market'] }] },
    stage('refinement', 'waiting', false),
    stage('color', 'waiting', false),
  ],
  parts: [
    { id: 'glass', name: 'Glass' },
    { id: 'ring', name: 'Ring', parent: 'glass' },
  ],
  steps,
};

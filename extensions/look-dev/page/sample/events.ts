/** What happened to the records in the examples. */
import { FILES } from './files.ts';
import { logOf } from './lists.ts';

const THEO = { user: 'theo', info: {} };
const IRIS = { user: 'iris', info: {} };
const MAKER = {
  user: 'maker',
  info: { 'agent-harness': 'Workbench 4', 'agent-model': 'Heron 2' },
  note: 'Sent by Workbench 4',
};

const REVIEW = {
  id: 'review',
  at: '2026-03-12T20:00:00Z',
  who: IRIS,
  record: 'lantern',
  says: 'Paint: needs changes',
  workflow: 'needs changes',
  text: 'The brass is right. The hook still reads thin from the pier.',
};
/** What its reviewer saw. */
const RESULTS = [
  {
    validation: 'outline',
    name: 'Outline',
    outcome: 'fail',
    finding: 'The hook is a quarter thinner than in the drawing.',
    evidence: [FILES.outline],
  },
  {
    validation: 'colors',
    name: 'Colors',
    outcome: 'pass',
    finding: 'All four materials match the sheet.',
    evidence: [],
  },
];

export const LANTERN_LOG = logOf([
  { ...REVIEW, results: RESULTS },
  {
    id: 'handed-in',
    at: '2026-03-12T16:10:00Z',
    who: MAKER,
    record: 'lantern',
    says: 'Paint: in review',
    workflow: 'in review',
  },
  {
    id: 'started',
    at: '2026-03-11T09:00:00Z',
    who: MAKER,
    record: 'lantern',
    says: 'Paint: in progress',
    workflow: 'in progress',
  },
  { id: 'created', at: '2026-03-11T08:30:00Z', who: THEO, record: 'lantern', says: 'Created', status: 'to-do' },
]);

export const HARBOR_LOG = logOf([
  REVIEW,
  {
    id: 'boat',
    at: '2026-03-12T14:30:00Z',
    who: MAKER,
    record: 'boat',
    says: 'Build: in progress',
    workflow: 'in progress',
  },
  {
    id: 'given',
    at: '2026-03-11T18:05:00Z',
    who: THEO,
    record: 'hook',
    says: 'Assigned to Prop maker',
    whom: 'maker',
    status: 'to-do',
  },
  { id: 'glowcap', at: '2026-03-11T15:00:00Z', who: IRIS, record: 'glowcap', says: 'Moved to Done', status: 'done' },
]);

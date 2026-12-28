/** What happened to the records in the examples. */
import type { Row } from '#page/for-pieces.ts';
import { FILES } from './files.ts';
import { logOf } from './lists.ts';

const THEO = { user: 'theo', info: {} };
const IRIS = { user: 'iris', info: {} };
const MAKER = {
  user: 'maker',
  info: { 'agent-harness': 'Workbench 4', 'agent-model': 'Heron 2' },
  note: 'Sent by Workbench 4',
};

/** What its reviewer saw. */
const RESULTS = [
  {
    validation: 'outline',
    name: 'Outline',
    outcome: 'fail',
    finding: 'The hook is a quarter thinner than in the drawing.',
    evidence: [FILES.outline],
    who: IRIS,
    at: '2026-03-12T19:50:00Z',
  },
  {
    validation: 'colors',
    name: 'Colors',
    outcome: 'pass',
    finding: 'All four materials match the sheet.',
    evidence: [],
    who: MAKER,
    at: '2026-03-12T16:00:00Z',
  },
];

const REVIEW = {
  id: 'review',
  at: '2026-03-12T20:00:00Z',
  who: IRIS,
  record: 'lantern',
  says: 'Paint: needs changes',
  workflowProgress: 'needs changes',
  text: 'The brass is right. The hook still reads thin from the pier.',
  results: RESULTS,
};

const EVENTS = [
  REVIEW,
  {
    id: 'handed-in',
    at: '2026-03-12T16:10:00Z',
    who: MAKER,
    record: 'lantern',
    says: 'Paint: in review',
    workflowProgress: 'in review',
  },
  {
    id: 'boat',
    at: '2026-03-12T14:30:00Z',
    who: MAKER,
    record: 'boat',
    says: 'Build: in progress',
    workflowProgress: 'in progress',
  },
  {
    id: 'given',
    at: '2026-03-11T18:05:00Z',
    who: THEO,
    record: 'hook',
    says: 'Assigned to',
    set: { property: 'assignee', value: ['maker'] },
    status: 'to-do',
  },
  { id: 'toy', at: '2026-03-11T15:00:00Z', who: IRIS, record: 'toy', says: 'Moved to Done', status: 'done' },
  {
    id: 'started',
    at: '2026-03-11T09:00:00Z',
    who: MAKER,
    record: 'lantern',
    says: 'Paint: in progress',
    workflowProgress: 'in progress',
  },
  { id: 'created', at: '2026-03-10T08:30:00Z', who: THEO, record: 'lantern', says: 'Created', status: 'to-do' },
];

export const HARBOR_LOG = logOf(EVENTS);

/** What happened to one of them. Somebody made it, at least. */
export function logFor({ id, properties }: Row) {
  const own = EVENTS.filter(({ record }) => record === id);
  const at = String(new Map<string, unknown>(Object.entries(properties)).get('at'));
  return logOf(own.length > 0 ? own : [{ id: 'made', at, who: THEO, record: id, says: 'Created', status: 'to-do' }]);
}

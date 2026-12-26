import types from '#types.json' with { type: 'json' };
import type { IconName } from '#calls/shapes/icons.ts';
import type { Formats } from './formats.ts';

type Said = Formats['types'];
type Way = Said['parents'][number];
type Child = Way['children'][number] & {
  /** The list of the child that says who it is, each for itself, such as the steps of an asset. */
  readonly each?: string;
};
interface Definitions extends Omit<Said, 'types' | 'parents'> {
  readonly types: readonly (Said['types'][number] & { readonly icon: IconName })[];
  readonly parents: readonly (Omit<Way, 'children'> & { readonly children: readonly Child[] })[];
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TypeScript reads each word in a JSON file as any text
const said = types as Said & Pick<Definitions, 'types'>;

/** An asset has nobody who works on all of it. It sits under whoever has something to do in one of its steps. */
const BY_STEP: Child = { type: 'asset', saved: 'child', as: 'step-assignee', each: 'steps' };

/** What this version calls some of what is worked out. Working and Free, for one, are no status of work. */
export const RENAMED: Readonly<Record<string, { readonly id: string; readonly name?: string }>> = {
  status: { id: 'user-status' },
  app: { id: 'agent-harness', name: 'Agent harness' },
  ai: { id: 'agent-model', name: 'Agent model' },
  effort: { id: 'agent-effort', name: 'Agent effort' },
};

/**
 * What types.json says every record can be, and what is worked out for it. The old version reads the same file, so what only
 * this one knows is added here: who has a step to do, and other names.
 */
export const definitions: Definitions = {
  ...said,
  parents: said.parents.map((way) =>
    way.id === 'assignee' ? Object.assign({}, way, { children: [...way.children, BY_STEP] }) : way,
  ),
  calculated: said.calculated.map((one) => Object.assign({}, one, RENAMED[one.id])),
  sections: said.sections.map((one) =>
    'by' in one && one.by.includes('assignee') ? Object.assign({}, one, { by: [...one.by, BY_STEP.as] }) : one,
  ),
};

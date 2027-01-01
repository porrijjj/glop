/** What can be said about work that somebody moves by hand from one file alone. Whether what it names is there is in nesting.ts. */
import { asFile } from './files.ts';
import type { Category } from './category.ts';
import { infoProblems } from './info.ts';
import type { Named } from './lists.ts';
import type { Files } from './shapes.ts';

/** A status that a project has for what somebody moves by hand. */
export interface Status extends Named {
  readonly category: Category;
  readonly hollow?: true;
}

/** Such work as it is now. */
export interface ByHand {
  readonly type: string;
  readonly name: string;
  readonly about?: string;
  readonly status: string;
  readonly properties?: Readonly<Record<string, unknown>>;
  readonly files?: Files;
}

interface Statuses {
  readonly statuses: readonly Status[];
  readonly whyNoStatus?: string | undefined;
}

/** What nobody can use such work with. `whyNoStatus` is set while nobody can read which statuses there are. */
export const byHandProblems = ({ statuses, whyNoStatus }: Statuses, work: ByHand): string[] => [
  ...(statuses.some((status) => status.id === work.status)
    ? []
    : [whyNoStatus ?? `statuses.json has no status with ID ${work.status}`]),
  ...infoProblems(
    (work.files ?? []).map((file) => ({ place: work.name, file: asFile(file) })),
    { kind: 'record', definedBy: 'a record without stages', properties: [] },
  ),
];

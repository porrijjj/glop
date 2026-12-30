/** What a stage says of the types of its main files. */
import { eitherOf } from '#backend/rules/lists.ts';
import type { Stage } from '#backend/rules/shapes.ts';
import { inWords } from '#backend/rules/whole-ids.ts';

interface Known {
  readonly id: string;
  readonly name: string;
}

/** Such as "Markdown or Text files". None when it takes any. */
export function takenBy({ file_types: named }: Pick<Stage, 'file_types'>, types: readonly Known[]): string | undefined {
  if (!named) return undefined;
  const names = named.map((id) => types.find((one) => one.id === id)?.name ?? inWords(id));
  return `${eitherOf(names)} files`;
}

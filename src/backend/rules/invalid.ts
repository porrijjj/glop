import { inTerminal, type Sentence } from './sentence.ts';

/** The data breaks a rule. `problems` has one sentence for each thing to put right. */
export class Invalid extends Error {
  override name = 'Invalid';
  readonly problems: readonly Sentence[];

  constructor(problems: readonly Sentence[]) {
    super(problems.map(inTerminal).join('\n'));
    this.problems = problems;
  }
}

/** Goes on only when nothing is wrong. */
export function refuse(problems: readonly Sentence[]): void {
  if (problems.length > 0) throw new Invalid(problems);
}

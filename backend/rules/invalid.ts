/** The data breaks a rule. `problems` has one sentence for each thing to put right. */
export class Invalid extends Error {
  override name = 'Invalid';
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(problems.join('\n'));
    this.problems = problems;
  }
}

/** Goes on only when nothing is wrong. */
export function refuse(problems: readonly string[]): void {
  if (problems.length > 0) throw new Invalid(problems);
}

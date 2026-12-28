/** Why nobody can calculate a property. */
import { onPage, type Sentence } from '#backend/rules/sentence.ts';

export interface Fault {
  readonly why: Sentence;
  /** Whether something else says it already, such as that an extension of the project is missing. */
  readonly isSaid?: true;
}

export class Wrong extends Error {
  readonly fault: Fault;
  constructor(fault: Fault) {
    super(onPage(fault.why));
    this.fault = fault;
  }
}

export const refuse = (why: Sentence): never => {
  throw new Wrong({ why });
};

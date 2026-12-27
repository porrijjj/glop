/** Why something with an extension went wrong, and whether it can still work. */
import { whyNot } from './connection.ts';
import { isFinal } from './refused.ts';

/** What somebody can do with an extension. */
export type Doing = 'install' | 'add' | 'leave' | 'uninstall' | 'update';

export interface Failure {
  readonly of: Doing;
  readonly why: string;
  /** Whether doing the same again can't change it. */
  readonly isFinal: boolean;
}

export const failureOf = (of: Doing, error: { readonly message: string }): Failure => ({
  of,
  why: whyNot(error),
  isFinal: isFinal(error),
});

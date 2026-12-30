/** Somebody who may have to review steps, and what others tell them. */
import type { Now } from '#backend/cache/now.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { commentsOf } from '#backend/files/now.ts';
import { isMaker } from '#backend/rules/makers.ts';
import { makersIn, type StepWorkflow } from '#backend/rules/step.ts';
import { isSame } from '#backend/rules/team.ts';
import { nextIn } from './next.ts';
import type { StagedHere } from './saved.ts';

type Comment = ReturnType<typeof commentsOf>[number];

export class Reviewer {
  readonly #setup: Now['setup'];
  /** Their ID, or their name when they aren't on the team. */
  readonly #id: string;

  constructor({ setup }: Pick<Now, 'setup'>, id: string) {
    this.#setup = setup;
    this.#id = id;
  }

  #isMe = (by: string): boolean => isSame(this.#setup.team, this.#id, by);

  /** Whether a step waits for their review. */
  isAsked(own: StagedHere, [key, found]: readonly [string, StepWorkflow]): boolean {
    if (found.workflowProgress !== 'in review') return false;
    const by = nextIn(own, key, found, this.#setup);
    return by !== undefined && this.#isMe(by) && !isMaker(this.#setup.team, makersIn(found.step), this.#id);
  }

  /** Whether somebody else said it, and after that moment. */
  isNew = ({ at, who }: Pick<Comment, 'at' | 'who'>, since: string): boolean =>
    at > since && !(who && this.#isMe(who.by));

  /** Whether it asks them something, or names them with a link or an `@`. */
  isFor({ question, closed, text = '' }: Comment): boolean {
    if (question && closed !== true && question.for.includes(this.#id)) return true;
    const { name } = userWith(this.#setup, this.#id) ?? { name: this.#id };
    return text.includes(this.#id) || text.toLowerCase().includes(`@${name.toLowerCase()}`);
  }
}

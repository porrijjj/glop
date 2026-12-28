/** What people do with a step from its files to Done, for tests. */
import type { FileInfo } from '#calls/shapes/files.ts';
import type { Asking } from './ask-all.ts';

interface At {
  readonly name: string;
  readonly stage?: string;
  readonly part?: string;
}
interface With {
  readonly note?: string;
  readonly fileInfo?: Record<string, FileInfo>;
}

/** Somebody who made none of the files, and reviews them. */
export const THEO = { by: 'Theo', userType: 'person' } as const;

export class Working {
  readonly #asking: Asking;

  constructor(asking: Asking) {
    this.#asking = asking;
  }

  async step(name: string, id: string) {
    const { workflow } = await this.#asking.show({ name });
    return workflow?.steps.find((one) => one.id === id);
  }

  /** What a reviewer says that they looked at. */
  async revision(name: string, id: string): Promise<string> {
    return (await this.step(name, id))?.revision ?? '';
  }

  /** The status of a record, and how far each of its steps is. */
  async progress(name: string): Promise<string[]> {
    const { row, workflow } = await this.#asking.show({ name });
    const steps = workflow?.steps.map(({ id, workflowProgress }) => `${id}: ${String(workflowProgress)}`) ?? [];
    return [String(row.status), ...steps.toSorted()];
  }

  /** Attaches files and asks for a review of them, also when it is In review with others. Gives their revision. */
  async send(at: At, files: string[], { note, fileInfo }: With = {}): Promise<string> {
    const own = { ...at, by: 'ann' };
    const { step: id } = await this.#asking.assign({ ...at, user: 'ann' });
    const before = await this.step(at.name, id ?? '');
    if (String(before?.workflowProgress) === 'in review') await this.#asking.move({ ...own, status: 'in progress' });
    await this.#asking.attach({ ...own, files, ...(fileInfo && { fileInfo }) });
    await this.#asking.move({ ...own, status: 'in review', ...(note !== undefined && { note }) });
    return this.revision(at.name, id ?? '');
  }

  /** Records what its only validation found. */
  taste(at: At, revision: string, outcome: 'pass' | 'fail' | 'open' = 'pass', finding = 'Sweet') {
    return this.#asking.result({ ...at, revision, validation: 'taste', outcome, finding });
  }

  review(at: At, revision: string, status = 'done', note = 'Good') {
    return this.#asking.move({ ...at, revision, status, note, ...THEO });
  }

  /** All of it at once. A part is also tasted. */
  async finish(at: At, files: string[], more: With = {}): Promise<void> {
    const revision = await this.send(at, files, more);
    if (at.part !== undefined) await this.taste(at, revision);
    await this.review(at, revision);
  }
}

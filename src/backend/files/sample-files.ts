/**
 * What tests do to the files of the projects they make up. All of them come here for that, so only this knows where those are
 * kept. `vitest.late.config.ts` runs some tests again with another file in place of this one.
 */
export * from './sample-on-disk.ts';

/** Whether they are kept in memory, for a test that is about a disk. */
export const isInMemory: boolean = false;

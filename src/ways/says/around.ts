/** What a text needs besides the answer it is about. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';

export type Project = Given<(typeof calls.project)['gives']>;
export type Names = Given<(typeof calls.show)['gives']>['names'];
export type Found = Given<(typeof calls.find)['gives']>;

export interface Around {
  readonly project: Project;
  /** An agent asks and hasn't said who it is. */
  readonly isUnnamed: boolean;
  /** Asks for a list, such as what belongs to a record. */
  readonly find: (asked: {
    readonly tab: string;
    readonly filters?: Record<string, string[]>;
    readonly take: number;
  }) => Promise<Found>;
}

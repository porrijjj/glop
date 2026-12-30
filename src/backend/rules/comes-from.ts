/** What work says of other work that it comes from. */
import type { BuildsOn } from './builds-on.ts';
import type { Named } from './lists.ts';

export interface ComesFrom {
  readonly fork?: {
    readonly origin: Named;
    /** The first stage that can differ from the origin. */
    readonly stage: string;
    /** The fingerprint of the files of each earlier step. None for one without any. */
    readonly fixed: Readonly<Record<string, string | null>>;
  };
  /** The step of other work that it is a layer on. */
  readonly builds_on?: BuildsOn;
}

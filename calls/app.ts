/** What the app gives the page beside the calls. In a browser it isn't there, so nobody can choose a folder there. */
import type { projectId } from './shapes/ids.ts';
import type { z } from 'zod';

export interface App {
  /**
   * Shows the folder dialog of the system. `id` is what `open` and `init` take as the project, and `folder` is only there
   * to be read. None when somebody closes the dialog without choosing.
   */
  readonly chooseFolder: () => Promise<{ readonly id: z.output<typeof projectId>; readonly folder: string } | null>;
}

declare global {
  interface Window {
    readonly glop?: App;
  }
}

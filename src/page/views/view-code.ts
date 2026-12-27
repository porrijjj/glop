/** What draws a view, and all that it gets. It is the same for those of Glopper and for those of extensions. */
import type { ComponentType } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import type { Listed } from '#page/data/lines.ts';

/** What a view without records gets, which stands alone in its tab. */
export interface GivenAlone {
  /** What the tab is about, for a screen reader. */
  readonly name: string;
  /** How much room it has from side to side. */
  readonly width: number;
  /** What the project says to it in `options` of the tab, which nobody has checked. */
  readonly options: Readonly<Record<string, unknown>>;
}

export interface GivenView extends GivenAlone {
  /** The records under their headings, for `Lines`. There is always something in it. */
  readonly list: Listed;
  /** Where the page remembers what is folded in the tab, for its headings. */
  readonly place: string;
  /** The same for how it is arranged, which a section has in common wherever it is. */
  readonly keeps: string;
  /** The record that is open beside it, if it is a view that opens them there. */
  readonly open: RecordId | undefined;
}

/** It draws everything under the toolbar, in a `Room`. */
export type ViewCode = ComponentType<GivenView>;
/** It draws everything under the tabs, in a `Room`. */
export type AloneCode = ComponentType<GivenAlone>;

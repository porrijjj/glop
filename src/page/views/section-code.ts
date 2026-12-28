/**
 * What draws a section of Details or a tab beside Details, and all that it gets. It is the same for those of Glopper and
 * for those of extensions.
 */
import type { ComponentType } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import type { Row } from '#calls/shapes/records.ts';
import type { Setup } from '#page/data/project.ts';
import type { Known } from '#page/data/record.ts';
import type { Shown } from './facts.tsx';

export type Section = Setup['sections'][number];

export interface GivenSection {
  /** The record it stands in. */
  readonly record: Row;
  /** Those the record lists. */
  readonly files: readonly File[];
  /** What the pieces for records need. */
  readonly shown: Shown;
  /** Everything Glopper knows of the record. */
  readonly known: Known;
  /** Where the record it was forked from opens. */
  readonly toOrigin: (record: RecordId) => string;
}

/** It draws everything under the name of the section, or under the row of tabs. */
export type SectionCode = ComponentType<GivenSection>;

/** Whether a record has a section or a tab that lists something. The log of what people can comment on is there from the start. */
export const hasList = ({ byId }: Shown, { row, sections }: Known, { id, log = false }: Section): boolean =>
  sections.some((one) => one.id === id) || (log && byId.typeOf(row)?.comments === true);

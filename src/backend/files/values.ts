/** What a record says for each of its properties. */
import type { Task } from './formats.ts';

type Saved = Task['properties'];
/** Of those that have a value. */
export type Values = Readonly<Record<string, NonNullable<Saved[string]>>>;

/** A line with `null` only keeps the place of a value, so that Git can merge two that are given at the same time. */
export const valuesOf = ({ text }: { readonly text: { readonly properties: Saved } }): Values =>
  Object.fromEntries(Object.entries(text.properties).flatMap(([id, value]) => (value === null ? [] : [[id, value]])));

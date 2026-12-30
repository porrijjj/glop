/**
 * The names in what an event says. It has only their IDs, as in `Moved to` and the ID of a status, and whoever shows it or
 * looks through it puts the names in. So another name for something never changes an event.
 */
import { extensionOf, ofProject, ownId } from '#backend/rules/whole-ids.ts';
import type { OwnRows } from './own-rows.ts';
import { type Setup, userWith } from './setup.ts';

type Named = Pick<Setup, 'statuses' | 'users' | 'properties' | 'withTypes' | 'own'>;
type Extension = OwnRows['rows'];
type Rows = readonly { readonly id: string; readonly name: string }[];

const nameIn = (all: Rows | undefined, id: string) => all?.find((one) => one.id === id)?.name;

/** That of something an extension or the project brings, by its whole ID. */
const broughtIn =
  (rowsOf: (extension: Extension) => Rows) =>
  ({ withTypes, own }: Named, whole: string) => {
    const from = extensionOf(whole);
    const rows = from === ofProject('validations') ? own.rows : withTypes.get(from)?.extension;
    return nameIn(rows && rowsOf(rows), ownId(whole)) ?? ownId(whole);
  };

const propertyIn = ({ properties }: Named, id: string) => properties.withOwn.find((one) => one.id === id);

/** What an event can name, and how to find what it is called now. What nobody knows is called by its ID. */
const NAMES = {
  status: ({ statuses }: Named, id: string) => nameIn(statuses, id) ?? id,
  user: (setup: Named, id: string) => userWith(setup, id)?.name ?? id,
  property: (setup: Named, id: string) => propertyIn(setup, id)?.name ?? id,
  /** By the ID of its property, a space and its own. */
  choice(setup: Named, both: string) {
    const at = both.indexOf(' ');
    const [id, own] = [both.slice(0, at), both.slice(at + 1)];
    const choices = propertyIn(setup, id)?.choices;
    return nameIn(choices === 'any' ? undefined : choices, own) ?? own;
  },
  stage: broughtIn(({ stages }) => stages),
  validation: broughtIn(({ validations }) => validations),
};
type Of = keyof typeof NAMES;
const isOne = (of: string): of is Of => Object.hasOwn(NAMES, of);

/** Unicode keeps these two for use inside a program, so nobody writes them. */
const [START, END] = ['\u{FDD0}', '\u{FDD1}'];
const NAME = new RegExp(`${START}([a-z]+) ([^${END}]*)${END}`, 'gu');

/** Stands for the name of something wherever an event says it. */
export const nameOf = (of: Of, id: string): string => `${START}${of} ${id}${END}`;

/** What it says to somebody, with every name as it is now. */
export const withNames = (says: string, setup: Named): string =>
  says.replaceAll(NAME, (all, of: string, id: string) => (isOne(of) ? NAMES[of](setup, id) : all));

/** What it says itself. */
export const withoutNames = (says: string): string => says.replaceAll(NAME, '\n');

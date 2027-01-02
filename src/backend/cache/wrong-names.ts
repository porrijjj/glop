/** What the author of an extension can't see in its own file: names in it that nothing has, and those that others have too. */
import type { OwnProperty } from '#backend/files/property.ts';
import { hasType } from '#backend/rules/definitions.ts';
import { allOf, idsOf, joined, toUse } from '#backend/rules/lists.ts';
import { inTerminal } from '#backend/rules/sentence.ts';
import { extensionOf, isWhole, wholeId } from '#backend/rules/whole-ids.ts';
import { withoutRules } from './extension-here.ts';
import type { Installed } from './from.ts';
import { listsOf } from './lists-of.ts';
import { addedBy } from './record-properties.ts';
import { isOfGlopper, twinsIn } from './wrong-properties.ts';

/** What is wrong with an extension, with its ID. */
type Wrong = readonly [extension: string, why: string];

const usableOf = ({ extensions }: Installed) => extensions.filter(({ why }) => why === undefined);
/** Whether one is here that nobody can use, which its own line says. */
const isBroken = ({ extensions }: Installed, id: string) =>
  extensions.some((one) => one.id === id && one.why !== undefined);
/** The IDs of every extension that can be used here, those that come with Glopper too. */
const usesOf = (installed: Installed): ReadonlySet<string> =>
  new Set([...installed.inEvery, ...idsOf(usableOf(installed))]);

/** All there is on this computer, as a project with these properties that uses every extension would have it. */
function everythingOf(installed: Installed, own: readonly OwnProperty[]) {
  const uses = usesOf(installed);
  const properties = addedBy({ properties: [...own] }, installed, { uses, without: new Map(), lost: [] });
  // The lists of all records with stages are only there with an extension that has some, so there is always one here
  const extensions = [...usableOf(installed).flatMap(({ forWork }) => forWork ?? []), withoutRules('', '')];
  return listsOf({ statuses: [], extensions }, properties);
}

/**
 * What is wrong with how the values of its properties are calculated, one sentence each. An extension names only Glopper and
 * itself, so nothing else has to be here.
 */
export const wrongCalculations = (installed: Installed): readonly Wrong[] =>
  everythingOf(installed, []).wrong.map(({ id, name, why }) => [
    extensionOf(id),
    `Property ${name}: ${inTerminal(why)}`,
  ]);

/** `wrong` is what to say about a name when its `owner` is here, or when nobody but Glopper can have such a name. */
function sayIn(installed: Installed) {
  const uses = usesOf(installed);
  return (named: string, owner: string, wrong: string): string[] => {
    if (owner === '' || uses.has(owner)) return [wrong];
    return isBroken(installed, owner) ? [] : [`references ${named}, which requires extension ${owner} (not installed)`];
  };
}

/** What is wrong with the tabs that the types of each extension open on, one sentence each. */
export function wrongOpens(installed: Installed): readonly Wrong[] {
  const say = sayIn(installed);
  return usableOf(installed).flatMap(({ id: extension, forWork }) =>
    (forWork?.types ?? []).flatMap(({ id, name, opens }) => {
      if (opens === undefined) return [];
      const owner = extensionOf(opens);
      const canHave = ({ types }: Installed['recordTabs'][number]) =>
        types === undefined || hasType(types, wholeId(extension, id));
      const its = installed.recordTabs.filter((one) => one.extension === owner && canHave(one));
      if (its.some((one) => one.id === opens)) return [];
      const only = installed.recordTabs.find((one) => one.id === opens)?.types;
      const wrong = only
        ? `references tab ${opens}, which is only available for ${allOf(only)}`
        : `references unknown tab ${opens}`;
      return say(opens, owner, `${wrong}${toUse(idsOf(its))}`).map((one): Wrong => [extension, `Type ${name} ${one}`]);
    }),
  );
}

/**
 * What is wrong with the names in the sections and the tabs of each extension, one sentence each. A name of an extension that isn't here
 * can be right. Any other property that nobody knows can be one of a project, so nothing says that it is wrong.
 */
export function wrongInSections(installed: Installed): readonly Wrong[] {
  const { all: lists, properties } = everythingOf(installed, []).collections;

  const say = sayIn(installed);
  /** What it wants to stand beside, which has to be one of the same. */
  const ofOther = (what: string, all: Installed['sections'], named: string | undefined): string[] => {
    if (named === undefined || all.some(({ id }) => id === named)) return [];
    const own = idsOf(all).filter((id) => !isWhole(id));
    return say(named, extensionOf(named), `references unknown ${what} ${named}${toUse(own)}`);
  };
  const ofData = (named: string): string[] =>
    lists.has(named) || isBroken(installed, named)
      ? []
      : [`references unknown data ${named}. Use ${joined([...lists.keys()])}`];
  const ofProperty = (named: string): string[] => {
    const owner = extensionOf(named);
    if (owner === '' || properties.some(({ id }) => id === named)) return [];
    return say(named, owner, `references ${named}, which does not exist in extension ${owner}`);
  };

  const inAll = (what: 'section' | 'tab', all: Installed['sections']) =>
    all
      .filter(({ id }) => isWhole(id))
      .flatMap(({ extension, name, after, before, data, by = [], from = [], properties: has = [] }) =>
        [
          ...ofOther(what, all, after ?? before),
          ...(data === undefined ? [] : ofData(data)),
          ...[...by, from, ...has].flat().flatMap(ofProperty),
        ].map((one) => [extension, `${what === 'tab' ? 'Tab' : 'Section'} ${name} ${one}`] as const),
      );
  return [...inAll('section', installed.sections), ...inAll('tab', installed.recordTabs)];
}

/** What is wrong with the kinds of the properties that extensions bring, one sentence each. */
export function wrongKinds(installed: Installed): readonly Wrong[] {
  const say = sayIn(installed);
  return installed.properties
    .filter(({ kind }) => isWhole(kind) && installed.propertyKinds.every(({ id }) => id !== kind))
    .flatMap(({ extension, name, kind }) => {
      const owner = extensionOf(kind);
      const named = `property kind ${kind}`;
      return say(named, owner, `references ${named}, which does not exist in extension ${owner}`).map((one): Wrong => [
        extension,
        `Property ${name} ${one}`,
      ]);
    });
}

/**
 * Properties of extensions with the name of another one, one sentence each. `own` are those of the project that somebody is in.
 * Nobody can rename what comes with Glopper, so only whoever has the other one is told.
 */
export function sameNames(installed: Installed, own: readonly OwnProperty[]): readonly Wrong[] {
  const twinsOf = twinsIn(everythingOf(installed, own).collections);
  const ofProject = new Set(own.map(({ id }) => id));
  const said = (id: string) => (isWhole(id) ? id : `one from ${ofProject.has(id) ? 'this project' : 'Glopper'}`);
  return installed.properties
    .filter(({ extension }) => !isOfGlopper(installed, extension))
    .flatMap((one) =>
      twinsOf(one).map((other): Wrong => [
        one.extension,
        `Property ${one.name} (${one.id}) has the same name as ${said(other.id)}. Use a unique name`,
      ]),
    );
}

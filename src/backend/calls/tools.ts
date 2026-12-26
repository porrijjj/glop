/** What the extensions of a project bring to make its assets with and to check them. */
import { isCalled } from '#backend/rules/names.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import type { calls } from '#calls/list.ts';
import { choose } from './changes/choose.ts';
import type { Answers } from './does.ts';
import { whereIn } from './shown/address.ts';
import { Mentioned } from './shown/names.ts';
import { rowOf, type Value } from './shown/row.ts';

type Extension = ReturnType<Now['setup']['extensionOf']>['extension'];
interface Thing {
  readonly id: string;
  readonly name: string;
}

/** Those of all extensions, each with an ID that no other has. */
function everyOne<Of extends Thing>({ setup }: Now, of: (extension: Extension) => readonly Of[]) {
  const all = Array.from(setup.withAssets.values()).flatMap(({ extension }) =>
    of(extension).map((own) => ({ from: extension.id, own })),
  );
  const isTwice = (id: string) => all.filter(({ own }) => own.id === id).length > 1;
  return all.map(({ from, own }) => {
    const { id, name } = own;
    return { id: isTwice(id) ? wholeId(from, id) : id, name, extension: from, own };
  });
}

/** All of them, or the one that somebody calls like this. */
function called<Of extends Thing>(all: readonly Of[], name: string | undefined, what: string): readonly Of[] {
  if (name === undefined) return all;
  const found = all.filter((one) => isCalled(name, one));
  if (found.length > 1 && !found.some(({ id }) => id === name))
    throw new Refused(
      `${name} matches ${found.length} results. Specify one by ID: ${found.map(({ id }) => id).join(', ')}`,
    );
  return [choose(all, name, what)];
}

/** What one fits, by the ID it has as a record. */
function fits(now: Now, record: string, mentioned: Mentioned): Record<string, Value> {
  const item = now.items.numbers([record]).get(record);
  return item === undefined ? {} : rowOf(now, item, mentioned).properties;
}

export const tools: Answers<typeof calls.tools> = (now, takes) => {
  const mentioned = new Mentioned(now);
  const all = called(
    everyOne(now, (extension) => extension.tools),
    takes.name,
    'a tool',
  );
  return {
    version: now.version,
    tools: all.map(({ id, name, extension, own: { id: own, use, args, files } }) => {
      const properties = fits(now, `${extension}.tools/${own}`, mentioned);
      return Object.assign(
        { id, name, extension, use, properties, files: whereIn(now, extension, files) },
        args !== undefined && { args },
      );
    }),
    names: mentioned.all(),
  };
};

export const validation: Answers<typeof calls.validation> = (now, takes) => {
  const mentioned = new Mentioned(now);
  const all = called(
    everyOne(now, (extension) => extension.validations),
    takes.name,
    'a validation',
  );
  return {
    version: now.version,
    validations: all.map(({ id, name, extension, own: { id: own, proves, required, evidence, files } }) => {
      const properties = fits(now, `${extension}.validations/${own}`, mentioned);
      return { id, name, extension, proves, required, evidence, properties, files: whereIn(now, extension, files) };
    }),
    names: mentioned.all(),
  };
};

/** What the extensions of a project and the project itself bring to make its records with and to check them. */
import type { Now } from '#backend/cache/now.ts';

import { methodOf } from '#backend/rules/rows.ts';
import { ofProject, PROJECT, wholeId } from '#backend/rules/whole-ids.ts';
import type { calls } from '#calls/list.ts';
import { chooseBrought } from './changes/choose.ts';
import type { Answers } from './does.ts';
import { whereIn } from './shown/address.ts';
import { Mentioned } from './shown/names.ts';
import { rowOf, type Value } from './shown/row.ts';

type Extension = Now['setup']['own']['rows'];
interface Thing {
  readonly id: string;
  readonly name: string;
}

/** Those of all extensions and of the project, each with the shortest ID that no other has. */
function everyOne<Of extends Thing>(
  { setup }: Now,
  kind: 'validations' | 'tools',
  of: (extension: Extension) => readonly Of[],
) {
  const extensions = Array.from(setup.withTypes.values(), ({ extension }) => extension);
  const all = [...extensions, setup.own.rows].flatMap((extension) =>
    of(extension).map((own) => ({ from: extension.id, own })),
  );
  const isTwice = (id: string) => all.filter(({ own }) => own.id === id).length > 1;
  return all.map(({ from, own }) => {
    const { id, name } = own;
    const whole = wholeId(from === PROJECT ? ofProject(kind) : from, id);
    return { id: whole, name, shown: isTwice(id) ? whole : id, extension: from, own };
  });
}

/** All of them, or the one that somebody calls like this. */
function called<Of extends Thing>(all: readonly Of[], name: string | undefined, what: string): readonly Of[] {
  if (name === undefined) return all;
  return [chooseBrought(all, name, what)];
}

/** What one fits, by the ID it has as a record. */
function fits(now: Now, record: string, mentioned: Mentioned): Record<string, Value> {
  const item = now.items.numbers([record]).get(record);
  return item === undefined ? {} : rowOf(now, item, mentioned).properties;
}

export const tools: Answers<typeof calls.tools> = (now, takes) => {
  const mentioned = new Mentioned(now);
  const all = called(
    everyOne(now, 'tools', (extension) => extension.tools),
    takes.name,
    'a tool',
  );
  return {
    version: now.version,
    tools: all.map(({ shown: id, name, extension, own: { id: own, use, args, files } }) => {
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
    everyOne(now, 'validations', ({ validations, tools: ofExtension }) =>
      validations.map((own) => Object.assign({}, own, methodOf(own, ofExtension))),
    ),
    takes.name,
    'a validation',
  );
  return {
    version: now.version,
    validations: all.map(({ shown: id, name, extension, own: { id: own, files, ...its } }) => {
      const { proves, method, tools: named, required, evidence } = its;
      const properties = fits(now, `${extension}.validations/${own}`, mentioned);
      const said = { proves, method, tools: named, required, evidence };
      return Object.assign({ id, name, extension, properties, files: whereIn(now, extension, files) }, said);
    }),
    names: mentioned.all(),
  };
};

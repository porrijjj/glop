/**
 * Looks up everything that the definition of a calculated property names. People write that by hand, so each mistake is said
 * in one sentence.
 */
import { HELD, isOfOthers, lookOf, type OfOthers } from '#backend/rules/calculation.ts';
import { hasComments } from '#backend/rules/comments.ts';
import { definitions, type Filter, type Look, type ValueFrom } from '#backend/rules/definitions.ts';
import { meant, partsOf } from '#backend/rules/filters.ts';
import { eitherOf, joined, toUse } from '#backend/rules/lists.ts';
import { extensionOf, isWhole, ownId } from '#backend/rules/whole-ids.ts';
import type { Calculation } from './calculation.ts';
import { type Around, type Known, knownIn, OF_GLOPPER } from './known-properties.ts';
import { ME } from './properties.ts';
import { refuse, Wrong } from './wrong.ts';

/** What others can name and be counted as. */
const RECORDS = definitions.types
  .filter(({ happened, document }) => happened !== true && document !== true)
  .map(({ id }) => id);
const many = (types: readonly string[]) =>
  types.map((type) => definitions.types.find(({ id }) => id === type)?.many ?? type).join(' or ');

/** What `values` can take from what a record holds itself, which are only properties of Glopper. */
const takenFrom = (list: keyof typeof HELD): string[] => {
  const all = Object.keys(HELD[list]).filter((one) => OF_GLOPPER.has(one));
  return all.length > 0 ? [eitherOf(all)] : [];
};

/** What it looks at, with the IDs of the project. */
interface Looks {
  readonly look: Look;
  readonly types: readonly string[];
  /** Whether it can be more than one. */
  readonly isSeveral: boolean;
}

/** `owner` is the extension that says it, or empty for the project. Glopper has none. */
type Owner = string | undefined;
const isExtension = (owner: Owner) => owner !== undefined && owner !== '';

const EVENT = `an event can only take values through its record, such as { "values": { "through": "record", "property": "assignee" } }`;

export class Defining {
  readonly #around: Around;
  /** By what somebody writes to name it. */
  readonly #known: ReadonlyMap<string, Known>;
  readonly #choices: ReadonlyMap<string, readonly string[] | undefined>;

  constructor(around: Around) {
    this.#around = around;
    this.#known = knownIn(around);
    this.#choices = new Map(
      around.collections.properties.map(({ id, choices }) => [id, choices?.map((one) => one.id)]),
    );
  }

  known = (id: string): Known | undefined => this.#known.get(id);

  /** An extension knows only Glopper and itself, wherever it is used. */
  #isOwn = (named: string, owner: Owner): boolean => !isExtension(owner) || extensionOf(named) === owner;

  #named(named: string, owner: Owner): Known {
    if (!OF_GLOPPER.has(named) && !this.#isOwn(named, owner))
      return refuse(`cannot use ${named}. An extension can only use its own properties and those of Glopper`);
    const found = this.#known.get(named);
    if (found) return found;
    const extension = extensionOf(named);
    const without = isWhole(named) ? this.#around.properties.whyWithout(extension) : undefined;
    if (without !== undefined)
      throw new Wrong({ why: without, ...(!this.#around.properties.isStrange(extension) && { isSaid: true }) });
    return refuse(
      isWhole(named)
        ? `uses unknown property ${ownId(named)} from extension ${extension}`
        : `uses unknown property ${named}`,
    );
  }

  /** The one whose choices it has, which is another one when it only takes the values of that. */
  #source(one: Known, seen: ReadonlySet<Known> = new Set()): Known {
    const [taken] = Object.values(one.types).flatMap((from) =>
      typeof from === 'object' && 'values' in from ? (this.#known.get(from.values.property) ?? []) : [],
    );
    const isOther = taken !== undefined && one.kind === 'choice' && !this.#choices.get(one.id) && !seen.has(taken);
    return isOther ? this.#source(taken, new Set([...seen, one])) : one;
  }

  #choicesIn(property: Known, named: readonly string[], owner: Owner): string[] {
    const { id, names } = this.#source(property);
    const known = this.#choices.get(id);
    return meant(id, named).map((choice) => {
      const own = this.#around.collections.ids.choice('', id, choice);
      if (choice === '') return own;
      if (choice === ME.id && names.includes('user'))
        return refuse(`cannot filter by ${ME.id} because a calculated property has the same value for everyone`);
      // Users and records are the project's
      if (names.length > 0 ? isExtension(owner) : isWhole(choice) && !this.#isOwn(choice, owner))
        return refuse(`cannot use ${choice}. An extension can only use its own values and those of Glopper`);
      if (!known) return own;
      // An asset still says its type while its extension is missing
      const isMissing = isWhole(choice) && this.#around.properties.whyWithout(extensionOf(choice)) !== undefined;
      return known.includes(own) || isMissing ? own : refuse(`uses unknown value ${choice} for ${property.name}`);
    });
  }

  #filter(filter: Filter, types: readonly string[], owner: Owner): Filter {
    const own = (all: ReturnType<typeof partsOf>['has']) =>
      all.map(([named, choices]) => {
        const property = this.#named(named, owner);
        if (!types.some((type) => type in property.types))
          refuse(`cannot filter by ${property.name} because ${many(types)} do not have it`);
        if (!['choice', 'user', 'record'].includes(property.kind))
          refuse(`cannot filter by ${property.name} because only choice, user, and record properties can be filtered`);
        return [property.id, this.#choicesIn(property, choices, owner)] as const;
      });
    const { has, not } = partsOf(filter);
    return { ...Object.fromEntries(own(has)), not: Object.fromEntries(own(not)) };
  }

  #look(look: Look, type: string, owner: Owner): Looks {
    const { filter = {} } = look;
    if ('in' in look) {
      const isThere = look.in === 'steps' ? type === 'asset' : hasComments(type);
      if (!isThere) refuse(`cannot use ${look.in} because ${many([type])} do not have any`);
      return { look: { in: look.in, filter: heldFilter(look.in, filter) }, types: [], isSeveral: true };
    }
    if ('by' in look) {
      const by = this.#named(look.by, owner);
      if (!by.names.includes(type)) refuse(`cannot use by ${look.by} because ${by.name} does not hold ${many([type])}`);
      const types = RECORDS.filter((one) => one in by.types);
      if (types.length === 0) refuse(`cannot use by ${look.by} because only events have ${by.name}`);
      return { look: { by: by.id, filter: this.#filter(filter, types, owner) }, types, isSeveral: true };
    }
    const { id, name, types, names, several } = this.#named(look.through, owner);
    if (names.length === 0) refuse(`cannot use through ${look.through} because ${name} does not hold records`);
    if (!(type in types)) refuse(`cannot use through ${look.through} because ${many([type])} do not have ${name}`);
    const own = { through: id, filter: this.#filter(filter, names, owner) };
    return { look: own, types: names, isSeveral: several.includes(type) };
  }

  /** The property that it takes values from. They have to be ones that it can have itself. */
  #taken(named: string, of: Known, type: string, { look, types, isSeveral }: Looks, owner: Owner): Known {
    if ('in' in look && !(OF_GLOPPER.has(named) && named in HELD[look.in]))
      refuse(`cannot take ${named} from ${look.in}${toUse(takenFrom(look.in))}`);
    const taken = this.#named(named, owner);
    if (!('in' in look) && !types.some((one) => one in taken.types))
      refuse(`cannot take ${taken.name} because ${many(types)} do not have it`);
    if (taken.kind !== of.kind) refuse(`takes ${taken.name}, so use kind ${taken.kind}`);
    const missing = taken.names.filter((one) => !of.names.includes(one));
    if (missing.length > 0) refuse(`takes ${taken.name}, so add ${joined(missing)} to of`);
    if (taken.others && !of.others)
      refuse(`takes ${taken.name}, which allows names outside the team, so add "others": true`);
    if ((isSeveral || types.some((one) => taken.several.includes(one))) && !of.several.includes(type))
      refuse(`can have several values for ${many([type])}, so add ${type} to several`);
    return taken;
  }

  /** How one type of it is calculated. `taken` is told of the property that it takes values from. */
  calculation(
    of: Known,
    type: string,
    from: OfOthers | 'itself',
    owner: Owner,
    taken: (one: Known) => void,
  ): Calculation {
    const own = { property: of.id, type };
    if (from === 'itself') {
      if (!of.names.includes(type))
        refuse(`"itself" requires ${type === 'user' ? 'kind user, or ' : ''}kind record with ${type} in of`);
      return { ...own, from, types: [] };
    }
    const looks = this.#look(lookOf(from), type, owner);
    const { look, types } = looks;
    if ('values' in from) {
      const other = this.#taken(from.values.property, of, type, looks, owner);
      const choices = this.#choices.get(this.#source(other).id);
      taken(other);
      return {
        ...own,
        types,
        from: { values: { ...look, property: other.id } },
        ...(choices && { choices }),
        ...(of.kind === 'link' && { isLink: true }),
      };
    }
    const [way, kind] = 'count' in from ? ['count', 'number'] : ['share', 'share'];
    if (of.kind !== kind) refuse(`${way} requires kind ${kind}`);
    if ('count' in from) return { ...own, types, from: { count: look } };
    const { done } = from.share;
    const finished = 'in' in look ? heldFilter(look.in, done) : this.#filter(done, types, owner);
    return { ...own, types, from: { share: { ...look, done: finished } } };
  }

  /** What an event takes from the record it happened to, which a list looks up itself. */
  ofRecord(of: Known, from: OfOthers | 'itself', owner: Owner): Known {
    if (from === 'itself' || !('values' in from)) return refuse(EVENT);
    const { property, ...look } = from.values;
    if (!('through' in look) || look.through !== 'record' || look.filter) return refuse(EVENT);
    const types = RECORDS.filter((one) => one !== 'user');
    return this.#taken(property, of, 'event', { look, types, isSeveral: false }, owner);
  }
}

function heldFilter(list: keyof typeof HELD, filter: Filter): Filter {
  const known = Object.keys(HELD[list]);
  const { has, not } = partsOf(filter);
  const wrong = [...has, ...not].map(([one]) => one).find((one) => !known.includes(one));
  return wrong === undefined ? filter : refuse(`cannot filter ${list} by ${wrong}. Use ${eitherOf(known)}`);
}

export const isDefined = (from: ValueFrom | undefined): from is OfOthers | 'itself' =>
  from === 'itself' || isOfOthers(from);
